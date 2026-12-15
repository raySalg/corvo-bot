const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isDatabaseReady } = require('../config/database');
const { RpHouse } = require('../models/RpHouse');
const { withKeyLock } = require('./rpMutex');

const FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'rp-houses.json');

const VALID_REGION_IDS = new Set([
  'none',
  'stark',
  'arryn',
  'tully',
  'greyjoy',
  'lannister',
  'targaryen',
  'tyrell',
  'baratheon',
  'martell',
  'free-cities',
  'old-valyria',
  'dothraki-sea',
  'old-ghis',
  'red-waste',
  'yi-ti',
]);

const DEFAULT_RP_HOUSES = [
  { id: 'default-stark', name: "Casa Stark", motto: "O Inverno Está Chegando", crestUrl: "https://wiki.geloefogo.com/images/d/d9/Stark_de_Winterfell.png", regionId: 'stark', locationId: '', seat: "Winterfell", sovereign: true, isDefault: true },
  { id: 'default-arryn', name: "Casa Arryn", motto: "Tão Alto Como a Honra", crestUrl: "https://wiki.geloefogo.com/images/9/95/Casa_Arryn_do_Ninho_da_%C3%81guia.png", regionId: 'arryn', locationId: '', seat: "Ninho da Águia", sovereign: true, isDefault: true },
  { id: 'default-tully', name: "Casa Tully", motto: "Família, Dever, Honra", crestUrl: "https://wiki.geloefogo.com/images/7/7f/Tully_de_Correrrio.png", regionId: 'tully', locationId: '', seat: "Correrrio", sovereign: true, isDefault: true },
  { id: 'default-greyjoy', name: "Casa Greyjoy", motto: "Nós Não Semeamos", crestUrl: "https://wiki.geloefogo.com/images/4/42/Greyjoy_de_Pyke.png", regionId: 'greyjoy', locationId: '', seat: "Pyke", sovereign: true, isDefault: true },
  { id: 'default-lannister', name: "Casa Lannister", motto: "Ouça-me Rugir!", crestUrl: "https://wiki.geloefogo.com/images/c/c1/CLannister_de_Rochedo_Casterly.png", regionId: 'lannister', locationId: '', seat: "Rochedo Casterly", sovereign: true, isDefault: true },
  { id: 'default-targaryen', name: "Casa Targaryen", motto: "Fogo e Sangue", crestUrl: "https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png", regionId: 'targaryen', locationId: '', seat: "Porto Real", sovereign: true, isDefault: true },
  { id: 'default-tyrell', name: "Casa Tyrell", motto: "Crescendo Fortes", crestUrl: "https://wiki.geloefogo.com/images/2/24/Tyrell_de_Fortaleza_das_%C3%81guas_Claras.png", regionId: 'tyrell', locationId: '', seat: "Jardim de Cima", sovereign: true, isDefault: true },
  { id: 'default-baratheon', name: "Casa Baratheon", motto: "Nossa é a Fúria", crestUrl: "https://wiki.geloefogo.com/images/5/54/Baratheon_Ponta_Tempestade.png", regionId: 'baratheon', locationId: '', seat: "Ponta Tempestade", sovereign: true, isDefault: true },
  { id: 'default-martell', name: "Casa Martell", motto: "Insubmissos, Não Curvados, Não Quebrados", crestUrl: "https://wiki.geloefogo.com/images/2/2d/Martell_de_Lan%C3%A7assolar.png", regionId: 'martell', locationId: '', seat: "Lançassolar", sovereign: true, isDefault: true },
  { id: 'default-umber', name: "Casa Umber", motto: "", crestUrl: "https://wiki.geloefogo.com/images/3/33/Umber_da_%C3%9Altima_Lareira.png", regionId: 'stark', locationId: 'umber', seat: "Última Lareira", sovereign: false, isDefault: true },
  { id: 'default-karstark', name: "Casa Karstark", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/a0/Karstark_de_Karhold.gif", regionId: 'stark', locationId: 'karstark', seat: "Karhold", sovereign: false, isDefault: true },
  { id: 'default-bolton', name: "Casa Bolton", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/76/Bolton.png", regionId: 'stark', locationId: 'bolton', seat: "Forte do Pavor", sovereign: false, isDefault: true },
  { id: 'default-mormont', name: "Casa Mormont", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/79/Mormont_da_Ilha_dos_Ursos.gif", regionId: 'stark', locationId: 'mormont', seat: "Ilha dos Ursos", sovereign: false, isDefault: true },
  { id: 'default-glover', name: "Casa Glover", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/a0/Glover_de_Bosque_Profundo.png", regionId: 'stark', locationId: 'glover', seat: "Bosque Profundo", sovereign: false, isDefault: true },
  { id: 'default-tallhart', name: "Casa Tallhart", motto: "", crestUrl: "https://wiki.geloefogo.com/images/b/b1/Tallhart_da_Pra%C3%A7a_de_Torrhen.gif", regionId: 'stark', locationId: 'tallhart', seat: "Praça de Torrhen", sovereign: false, isDefault: true },
  { id: 'default-cerwyn', name: "Casa Cerwyn", motto: "", crestUrl: "https://wiki.geloefogo.com/images/b/b0/Cerwyn_de_Castelo_Cerwyn.gif", regionId: 'stark', locationId: 'cerwyn', seat: "Castelo Cerwyn", sovereign: false, isDefault: true },
  { id: 'default-hornwood', name: "Casa Hornwood", motto: "", crestUrl: "https://wiki.geloefogo.com/images/6/63/Hornwood_de_Hornwood.gif", regionId: 'stark', locationId: 'hornwood', seat: "Hornwood", sovereign: false, isDefault: true },
  { id: 'default-manderly', name: "Casa Manderly", motto: "", crestUrl: "https://wiki.geloefogo.com/images/0/0a/Manderly_de_Porto_Branco.png", regionId: 'stark', locationId: 'manderly', seat: "Porto Branco", sovereign: false, isDefault: true },
  { id: 'default-dustin', name: "Casa Dustin", motto: "", crestUrl: "https://wiki.geloefogo.com/images/0/0f/Dustin_de_Vila_Acidentada.gif", regionId: 'stark', locationId: 'dustin', seat: "Vila Acidentada", sovereign: false, isDefault: true },
  { id: 'default-ryswell', name: "Casa Ryswell", motto: "", crestUrl: "https://wiki.geloefogo.com/images/4/4e/Ryswell_dos_Regatos.png", regionId: 'stark', locationId: 'ryswell', seat: "Os Regatos", sovereign: false, isDefault: true },
  { id: 'default-flint', name: "Casa Flint", motto: "", crestUrl: "https://wiki.geloefogo.com/images/b/b9/Flint_do_Dedo_de_Pederneira.gif", regionId: 'stark', locationId: 'flint', seat: "Dedo de Pederneira", sovereign: false, isDefault: true },
  { id: 'default-reed', name: "Casa Reed", motto: "", crestUrl: "https://wiki.geloefogo.com/images/0/0e/Reed_da_Atalaia_da_%C3%81gua_Cinzenta.png", regionId: 'stark', locationId: 'reed', seat: "Atalaia da Água Cinzenta", sovereign: false, isDefault: true },
  { id: 'default-royce', name: "Casa Royce", motto: "", crestUrl: "https://wiki.geloefogo.com/images/5/52/Royce-de_Pedrarruna.png", regionId: 'arryn', locationId: 'royce', seat: "Pedrarruna", sovereign: false, isDefault: true },
  { id: 'default-corbray', name: "Casa Corbray", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/a0/Corbray_de_Lar_do_Cora%C3%A7%C3%A3o.png", regionId: 'arryn', locationId: 'corbray', seat: "Lar do Coração", sovereign: false, isDefault: true },
  { id: 'default-baelish', name: "Casa Baelish", motto: "", crestUrl: "https://wiki.geloefogo.com/images/e/e5/Baelish-dos-Dedos.png", regionId: 'arryn', locationId: 'baelish', seat: "Os Dedos", sovereign: false, isDefault: true },
  { id: 'default-hunter', name: "Casa Hunter", motto: "", crestUrl: "https://wiki.geloefogo.com/images/1/1a/Hunter_de_Solar_de_Longarco.png", regionId: 'arryn', locationId: 'hunter', seat: "Salão do Arco Longo", sovereign: false, isDefault: true },
  { id: 'default-waynwood', name: "Casa Waynwood", motto: "", crestUrl: "https://wiki.geloefogo.com/images/c/c9/Waynwood_de_Ferrobles.png", regionId: 'arryn', locationId: 'waynwood', seat: "Ferrocarvalho", sovereign: false, isDefault: true },
  { id: 'default-redfort', name: "Casa Redfort", motto: "", crestUrl: "https://wiki.geloefogo.com/images/f/ff/Redfort_de_Forte_Vermelho.png", regionId: 'arryn', locationId: 'redfort', seat: "Forte Vermelho", sovereign: false, isDefault: true },
  { id: 'default-grafton', name: "Casa Grafton", motto: "", crestUrl: "https://wiki.geloefogo.com/images/2/2e/Grafton_de_Vila_Gaivota.png", regionId: 'arryn', locationId: 'grafton', seat: "Vila Gaivota", sovereign: false, isDefault: true },
  { id: 'default-belmore', name: "Casa Belmore", motto: "", crestUrl: "https://wiki.geloefogo.com/images/f/fc/Belmore_de_Cantoforte.png", regionId: 'arryn', locationId: 'belmore', seat: "Cantoforte", sovereign: false, isDefault: true },
  { id: 'default-frey', name: "Casa Frey", motto: "", crestUrl: "https://wiki.geloefogo.com/images/4/48/Frey_das_G%C3%AAmeas.png", regionId: 'tully', locationId: 'frey', seat: "As Gêmeas", sovereign: false, isDefault: true },
  { id: 'default-mallister', name: "Casa Mallister", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/7f/Mallister_de_Guardamar.png", regionId: 'tully', locationId: 'mallister', seat: "Guardamar", sovereign: false, isDefault: true },
  { id: 'default-blackwood', name: "Casa Blackwood", motto: "", crestUrl: "https://wiki.geloefogo.com/images/8/84/Blackwood_do_Solar_de_Corvarbor.png", regionId: 'tully', locationId: 'blackwood', seat: "Solar de Corvarbor", sovereign: false, isDefault: true },
  { id: 'default-bracken', name: "Casa Bracken", motto: "", crestUrl: "https://wiki.geloefogo.com/images/8/8a/Bracken_de_Barreira_de_Pedra.png", regionId: 'tully', locationId: 'bracken', seat: "Barreira de Pedra", sovereign: false, isDefault: true },
  { id: 'default-whent', name: "Casa Whent", motto: "", crestUrl: "https://wiki.geloefogo.com/images/f/f6/Whent_de_Harrenhall.png", regionId: 'tully', locationId: 'whent', seat: "Harrenhal", sovereign: false, isDefault: true },
  { id: 'default-vance', name: "Casa Vance", motto: "", crestUrl: "https://wiki.geloefogo.com/images/1/13/CVance_de_Atranta.png", regionId: 'tully', locationId: 'vance', seat: "Descanso do Viajante", sovereign: false, isDefault: true },
  { id: 'default-piper', name: "Casa Piper", motto: "", crestUrl: "https://wiki.geloefogo.com/images/e/e3/Piper_de_Donzelarosa.png", regionId: 'tully', locationId: 'piper', seat: "Donzela Rosa", sovereign: false, isDefault: true },
  { id: 'default-darry', name: "Casa Darry", motto: "", crestUrl: "https://wiki.geloefogo.com/images/4/40/Darry_de_Darry.png", regionId: 'tully', locationId: 'darry', seat: "Castelo Darry", sovereign: false, isDefault: true },
  { id: 'default-mooton', name: "Casa Mooton", motto: "", crestUrl: "https://wiki.geloefogo.com/images/8/8d/Mooton_de_Lagoa_da_Donzela.png", regionId: 'tully', locationId: 'mooton', seat: "Lagoa da Donzela", sovereign: false, isDefault: true },
  { id: 'default-harlaw', name: "Casa Harlaw", motto: "", crestUrl: "https://wiki.geloefogo.com/images/d/d9/Harlaw_de_Dez_Torres.png", regionId: 'greyjoy', locationId: 'harlaw', seat: "Dez Torres", sovereign: false, isDefault: true },
  { id: 'default-goodbrother', name: "Casa Goodbrother", motto: "", crestUrl: "https://wiki.geloefogo.com/images/3/3c/Goodbrother_de_Cornartelo.png", regionId: 'greyjoy', locationId: 'goodbrother', seat: "Chifre de Martelo", sovereign: false, isDefault: true },
  { id: 'default-botley', name: "Casa Botley", motto: "", crestUrl: "https://wiki.geloefogo.com/images/6/68/Botley_de_Fidalporto.png", regionId: 'greyjoy', locationId: 'botley', seat: "Portolorde", sovereign: false, isDefault: true },
  { id: 'default-blacktyde', name: "Casa Blacktyde", motto: "", crestUrl: "https://wiki.geloefogo.com/images/2/21/Blacktyde_de_Pretamare.png", regionId: 'greyjoy', locationId: 'blacktyde', seat: "Maré Negra", sovereign: false, isDefault: true },
  { id: 'default-banefort', name: "Casa Banefort", motto: "", crestUrl: "https://wiki.geloefogo.com/images/9/92/Banefort_de_Forte_Desgra%C3%A7a.png", regionId: 'lannister', locationId: 'banefort', seat: "Forte do Terror", sovereign: false, isDefault: true },
  { id: 'default-westerling', name: "Casa Westerling", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/70/Westerling_do_Despenhadeiro.png", regionId: 'lannister', locationId: 'westerling', seat: "O Penhasco", sovereign: false, isDefault: true },
  { id: 'default-marbrand', name: "Casa Marbrand", motto: "", crestUrl: "https://wiki.geloefogo.com/images/d/dc/Marbrand_de_Cinzamarca.png", regionId: 'lannister', locationId: 'marbrand', seat: "Marcacinza", sovereign: false, isDefault: true },
  { id: 'default-lefford', name: "Casa Lefford", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/af/Lefford_do_Dente_Dourado.png", regionId: 'lannister', locationId: 'lefford', seat: "Dente Dourado", sovereign: false, isDefault: true },
  { id: 'default-brax', name: "Casa Brax", motto: "", crestUrl: "https://wiki.geloefogo.com/images/8/8d/Brax_de_Valecorno.png", regionId: 'lannister', locationId: 'brax', seat: "Vale do Chifre", sovereign: false, isDefault: true },
  { id: 'default-lydden', name: "Casa Lydden", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/73/Lydenn_de_Covafunda.png", regionId: 'lannister', locationId: 'lydden', seat: "Covil Profundo", sovereign: false, isDefault: true },
  { id: 'default-serrett', name: "Casa Serrett", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/ad/Serrett_de_Colina_de_Prata.png", regionId: 'lannister', locationId: 'serrett', seat: "Colina Prateada", sovereign: false, isDefault: true },
  { id: 'default-swyft', name: "Casa Swyft", motto: "", crestUrl: "https://wiki.geloefogo.com/images/c/c3/Swyft_de_Milharal.png", regionId: 'lannister', locationId: 'swyft', seat: "Campomilho", sovereign: false, isDefault: true },
  { id: 'default-crakehall', name: "Casa Crakehall", motto: "", crestUrl: "https://wiki.geloefogo.com/images/f/f1/Crakehall_de_Pa%C3%A7o_de_Codorniz.png", regionId: 'lannister', locationId: 'crakehall', seat: "Crakehall", sovereign: false, isDefault: true },
  { id: 'default-clegane', name: "Casa Clegane", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/7a/CClegane.png", regionId: 'lannister', locationId: 'clegane', seat: "Torre Clegane", sovereign: false, isDefault: true },
  { id: 'default-plumm', name: "Casa Plumm", motto: "Venha Experimentar-me", crestUrl: "https://wiki.geloefogo.com/images/thumb/b/b5/CPlumm.png/161px-CPlumm.png", regionId: 'lannister', locationId: 'plumm', seat: "Colina Dourada", sovereign: false, isDefault: true },
  {
    id: 'default-reyne',
    name: "Casa Reyne",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/e/e5/Reyne_de_Castamere.png",
    regionId: 'lannister',
    locationId: 'reyne',
    seat: "Castamere",
    description: "Antiga e riquíssima casa das Terras Ocidentais, senhora das minas de ouro e prata sob a fortaleza subterrânea de Castamere. Orgulhosos rivais dos Lannister de Rochedo Casterly, ostentam o leão vermelho de cauda bifurcada em campo prateado.",
    sovereign: false,
    isDefault: true,
  },
  { id: 'default-velaryon', name: "Casa Velaryon", motto: "", crestUrl: "https://wiki.geloefogo.com/images/6/60/Velaryon_de_Derivamarca.gif", regionId: 'targaryen', locationId: 'velaryon', seat: "Derivamarca", sovereign: false, isDefault: true },
  { id: 'default-celtigar', name: "Casa Celtigar", motto: "", crestUrl: "https://wiki.geloefogo.com/images/5/51/Celtigar_da_Ilha_da_Garra.gif", regionId: 'targaryen', locationId: 'celtigar', seat: "Ilha da Garra", sovereign: false, isDefault: true },
  { id: 'default-rosby', name: "Casa Rosby", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/79/Rosby.gif", regionId: 'targaryen', locationId: 'rosby', seat: "Rosby", sovereign: false, isDefault: true },
  { id: 'default-stokeworth', name: "Casa Stokeworth", motto: "", crestUrl: "https://wiki.geloefogo.com/images/e/eb/Stokeworth.gif", regionId: 'targaryen', locationId: 'stokeworth', seat: "Stokeworth", sovereign: false, isDefault: true },
  { id: 'default-massey', name: "Casa Massey", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/7a/Massey.gif", regionId: 'targaryen', locationId: 'massey', seat: "Dançapedra", sovereign: false, isDefault: true },
  { id: 'default-rykker', name: "Casa Rykker", motto: "", crestUrl: "https://wiki.geloefogo.com/images/d/d1/Rykker.gif", regionId: 'targaryen', locationId: 'rykker', seat: "Valdocaso", sovereign: false, isDefault: true },
  {
    id: 'default-darklyn',
    name: "Casa Darklyn",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/4c/Darklyn_de_Valdocaso.gif",
    regionId: 'targaryen',
    locationId: 'darklyn',
    seat: "Forte Pardo",
    description: "Poderosa casa ancestral das Terras da Coroa, senhora do Forte Pardo e de Valdocaso às margens da Baía da Água Negra. Antigos Reis de Valdocaso, orgulham-se dos sete cavaleiros da família que serviram na Guarda Real, celebrados nos sete escudos brancos de seu brasão.",
    sovereign: false,
    isDefault: true,
  },
  { id: 'default-oakheart', name: "Casa Oakheart", motto: "", crestUrl: "https://wiki.geloefogo.com/images/b/b7/Oakheart_de_Carvalho_Velho.png", regionId: 'tyrell', locationId: 'oakheart', seat: "Velho Carvalho", sovereign: false, isDefault: true },
  { id: 'default-rowan', name: "Casa Rowan", motto: "", crestUrl: "https://wiki.geloefogo.com/images/c/c1/Rowan_de_Bosque_Dourado.png", regionId: 'tyrell', locationId: 'rowan', seat: "Bosque Dourado", sovereign: false, isDefault: true },
  { id: 'default-crane', name: "Casa Crane", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/ab/Crane_do_Lago_Vermelho.png", regionId: 'tyrell', locationId: 'crane', seat: "Lago Vermelho", sovereign: false, isDefault: true },
  { id: 'default-caswell', name: "Casa Caswell", motto: "", crestUrl: "https://wiki.geloefogo.com/images/3/37/Caswell_de_Ponteamarga.png", regionId: 'tyrell', locationId: 'caswell', seat: "Ponteamarga", sovereign: false, isDefault: true },
  { id: 'default-fossoway', name: "Casa Fossoway", motto: "", crestUrl: "https://wiki.geloefogo.com/images/9/9e/Fossoway_do_Solar_de_Cidea.png", regionId: 'tyrell', locationId: 'fossoway', seat: "Salão de Cidra", sovereign: false, isDefault: true },
  { id: 'default-florent', name: "Casa Florent", motto: "", crestUrl: "https://wiki.geloefogo.com/images/6/6a/Florent_da_Fortaleza_das_%C3%81guas_Claras.png", regionId: 'tyrell', locationId: 'florent', seat: "Fortaleza de Águas Claras", sovereign: false, isDefault: true },
  { id: 'default-tarly', name: "Casa Tarly", motto: "", crestUrl: "https://wiki.geloefogo.com/images/5/5c/Tarly_de_Monte_Chifre.png", regionId: 'tyrell', locationId: 'tarly', seat: "Monte Chifre", sovereign: false, isDefault: true },
  { id: 'default-hightower', name: "Casa Hightower", motto: "", crestUrl: "https://wiki.geloefogo.com/images/6/66/Hightower_de_Torralta.png", regionId: 'tyrell', locationId: 'hightower', seat: "Vilavelha", sovereign: false, isDefault: true },
  { id: 'default-redwyne', name: "Casa Redwyne", motto: "", crestUrl: "https://wiki.geloefogo.com/images/4/46/Redwyne_da_%C3%81rvore.png", regionId: 'tyrell', locationId: 'redwyne', seat: "A Árvore", sovereign: false, isDefault: true },
  {
    id: 'default-peake',
    name: "Casa Peake",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/5a/Peake_de_Starpike.png",
    regionId: 'tyrell',
    locationId: 'peake',
    seat: "Pontestrelada",
    description: "Antiga e ambiciosa casa das Marcas da Campina, com sede em Pontestrelada. Outrora senhores de três castelos — representados pelos três castelos negros em campo laranja — perderam Alvobosque e Solar de Pó após apoiarem Daemon Blackfyre na Primeira Rebelião.",
    sovereign: false,
    isDefault: true,
  },
  { id: 'default-tarth', name: "Casa Tarth", motto: "", crestUrl: "https://wiki.geloefogo.com/images/4/4b/Tarth_de_Solar_do_Entardecer.png", regionId: 'baratheon', locationId: 'tarth', seat: "Solar do Entardecer", sovereign: false, isDefault: true },
  { id: 'default-connington', name: "Casa Connington", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/75/Connington_de_Poleiro_do_Grifo.png", regionId: 'baratheon', locationId: 'connington', seat: "Poleiro do Grifo", sovereign: false, isDefault: true },
  { id: 'default-swann', name: "Casa Swann", motto: "", crestUrl: "https://wiki.geloefogo.com/images/5/57/Swann_de_Pedrelmo.png", regionId: 'baratheon', locationId: 'swann', seat: "Pedrelmo", sovereign: false, isDefault: true },
  { id: 'default-dondarrion', name: "Casa Dondarrion", motto: "", crestUrl: "https://wiki.geloefogo.com/images/c/c3/Dondarrion_de_Portonegro.png", regionId: 'baratheon', locationId: 'dondarrion', seat: "Portonegro", sovereign: false, isDefault: true },
  { id: 'default-caron', name: "Casa Caron", motto: "", crestUrl: "https://wiki.geloefogo.com/images/c/c0/Caron_de_Nocticantiga.png", regionId: 'baratheon', locationId: 'caron', seat: "Nocticanção", sovereign: false, isDefault: true },
  { id: 'default-selmy', name: "Casa Selmy", motto: "", crestUrl: "https://wiki.geloefogo.com/images/b/be/Selmy_de_Solar_de_Colheitas.png", regionId: 'baratheon', locationId: 'selmy', seat: "Solar da Colheita", sovereign: false, isDefault: true },
  { id: 'default-estermont', name: "Casa Estermont", motto: "", crestUrl: "https://wiki.geloefogo.com/images/2/24/Estermont_de_Pedraverde.png", regionId: 'baratheon', locationId: 'estermont', seat: "Pedraverde", sovereign: false, isDefault: true },
  { id: 'default-penrose', name: "Casa Penrose", motto: "", crestUrl: "https://wiki.geloefogo.com/images/5/56/Penrose_de_Pergaminhos.png", regionId: 'baratheon', locationId: 'penrose', seat: "Pergaminhos", sovereign: false, isDefault: true },
  { id: 'default-yronwood', name: "Casa Yronwood", motto: "", crestUrl: "https://wiki.geloefogo.com/images/d/dc/Yronwood_de_Paloferro.png", regionId: 'martell', locationId: 'yronwood', seat: "Yronwood", sovereign: false, isDefault: true },
  { id: 'default-dayne', name: "Casa Dayne", motto: "", crestUrl: "https://wiki.geloefogo.com/images/1/13/Dayne_de_Tombastela.png", regionId: 'martell', locationId: 'dayne', seat: "Tombastela", sovereign: false, isDefault: true },
  { id: 'default-fowler', name: "Casa Fowler", motto: "", crestUrl: "https://wiki.geloefogo.com/images/f/fa/Fowler_de_Alcanceleste.png", regionId: 'martell', locationId: 'fowler', seat: "Tumbacéu", sovereign: false, isDefault: true },
  { id: 'default-blackmont', name: "Casa Blackmont", motto: "", crestUrl: "https://wiki.geloefogo.com/images/e/ea/Blackmont_de_Monpreto.png", regionId: 'martell', locationId: 'blackmont', seat: "Montenegro", sovereign: false, isDefault: true },
  { id: 'default-uller', name: "Casa Uller", motto: "", crestUrl: "https://wiki.geloefogo.com/images/5/5c/Uller_de_Toca_do_Inferno.png", regionId: 'martell', locationId: 'uller', seat: "Toca do Inferno", sovereign: false, isDefault: true },
  { id: 'default-qorgyle', name: "Casa Qorgyle", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/a7/Qorgyle_de_Arenito.png", regionId: 'martell', locationId: 'qorgyle', seat: "Arenito", sovereign: false, isDefault: true },
  { id: 'default-jordayne', name: "Casa Jordayne", motto: "", crestUrl: "https://wiki.geloefogo.com/images/4/42/Jordayne_de_Tor.png", regionId: 'martell', locationId: 'jordayne', seat: "O Tor", sovereign: false, isDefault: true },
  { id: 'default-allyrion', name: "Casa Allyrion", motto: "", crestUrl: "https://wiki.geloefogo.com/images/a/a6/Allyrion.png", regionId: 'martell', locationId: 'allyrion', seat: "Graçadivina", sovereign: false, isDefault: true },
  { id: 'default-toland', name: "Casa Toland", motto: "", crestUrl: "https://wiki.geloefogo.com/images/7/74/Toland_de_Montesp%C3%ADrito.png", regionId: 'martell', locationId: 'toland', seat: "Colina Fantasma", sovereign: false, isDefault: true },
  {
    id: 'default-blackfyre',
    name: "Casa Blackfyre",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/f/fe/Casa_Blackfyre_de_Porto_Real.png",
    regionId: 'free-cities',
    locationId: 'blackfyre',
    seat: "Tyrosh",
    description: "Ramo cadete legitimado da Casa Targaryen fundado por Daemon Blackfyre, portador da espada de aço valiriano Blackfyre. Exilada em Essos após a Primeira Rebelião, a casa consolidou seu domínio e base em Tyrosh, apoiada por Açoamargo e pela Companhia Dourada sob o estandarte do dragão negro de três cabeças em campo vermelho.",
    sovereign: false,
    isDefault: true,
  },
];

const EXTRA_DEFAULT_LOCATIONS = ['plumm', 'reyne', 'blackfyre', 'darklyn', 'peake'];

const memoryStore = new Map();
const seededGuilds = new Set();

function loadFallbackStore() {
  try {
    if (!fs.existsSync(FALLBACK_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [k, list] of Object.entries(raw)) {
        if (Array.isArray(list)) memoryStore.set(k, list);
      }
    }
  } catch {
  }
}

function persistFallbackStore() {
  try {
    fs.mkdirSync(path.dirname(FALLBACK_FILE), { recursive: true });
    const obj = Object.fromEntries(memoryStore.entries());
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch {
  }
}

loadFallbackStore();

function getMemoryGuildList(guildId) {
  const key = String(guildId || 'default');
  if (!memoryStore.has(key)) {
    memoryStore.set(
      key,
      DEFAULT_RP_HOUSES.map((h) => ({ ...h, guildId: key })),
    );
    persistFallbackStore();
    return memoryStore.get(key);
  }
  const list = memoryStore.get(key);
  let changed = false;
  for (const locId of EXTRA_DEFAULT_LOCATIONS) {
    if (!list.some((h) => h.locationId === locId)) {
      const entry = DEFAULT_RP_HOUSES.find((h) => h.locationId === locId);
      if (entry) {
        list.push({ ...entry, guildId: key });
        changed = true;
      }
    }
  }
  if (changed) persistFallbackStore();
  return list;
}

function parseMaxSlots(rawMaxSlots, legacySlotsText = '') {
  if (rawMaxSlots !== undefined && rawMaxSlots !== null && rawMaxSlots !== '') {
    const parsed = Number(rawMaxSlots);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.min(200, Math.floor(parsed));
    }
  }
  const text = String(legacySlotsText || '').trim();
  const fractionMatch = text.match(/\d+\s*\/\s*(\d+)/);
  if (fractionMatch) {
    return Math.min(200, Math.max(0, Number(fractionMatch[1]) || 0));
  }
  const numberMatch = text.match(/(\d+)/);
  if (numberMatch) {
    return Math.min(200, Math.max(0, Number(numberMatch[1]) || 0));
  }
  return 0;
}

function formatSlotsLabel(occupiedCount, maxSlots, fallback = '') {
  if (maxSlots > 0) {
    return `${occupiedCount}/${maxSlots} vagas`;
  }
  return fallback || (occupiedCount > 0 ? `${occupiedCount} ocupadas` : 'Ilimitadas');
}

function validateRpHouseInput(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const lord = typeof body.lord === 'string' ? body.lord.trim() : '';
  const motto = typeof body.motto === 'string' ? body.motto.trim() : '';
  const seat = typeof body.seat === 'string' ? body.seat.trim() : '';
  const regionId = typeof body.regionId === 'string' ? body.regionId.trim() : '';
  const locationId = typeof body.locationId === 'string' ? body.locationId.trim() : '';
  const crestUrl = typeof body.crestUrl === 'string' ? body.crestUrl.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const previousLords = typeof body.previousLords === 'string' ? body.previousLords.trim() : '';
  const slots = typeof body.slots === 'string' ? body.slots.trim() : '';
  const familyTree = typeof body.familyTree === 'string' ? body.familyTree.trimEnd() : '';
  const roleId = typeof body.roleId === 'string' ? body.roleId.trim() : '';
  const maxSlots = parseMaxSlots(body.maxSlots, slots);

  if (!name || name.length > 80) {
    throw Object.assign(new Error('Informe um nome válido para a casa (máx. 80 caracteres).'), { status: 400 });
  }
  if (!VALID_REGION_IDS.has(regionId)) {
    throw Object.assign(new Error('Selecione uma localidade/região válida do mapa.'), { status: 400 });
  }
  if (locationId && !/^[a-z0-9-]+$/i.test(locationId)) {
    throw Object.assign(new Error('Localidade exata inválida.'), { status: 400 });
  }
  if (roleId && !/^\d{17,20}$/.test(roleId)) {
    throw Object.assign(new Error('ID do cargo Discord inválido.'), { status: 400 });
  }
  const isHttpUrl = /^https?:\/\/\S+$/i.test(crestUrl);
  const isDataImg = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(crestUrl);
  if (crestUrl && !isHttpUrl && !isDataImg) {
    throw Object.assign(new Error('Envie um arquivo de imagem válido (PNG, JPG, WebP ou GIF) ou uma URL http(s).'), { status: 400 });
  }
  if (crestUrl.length > 280000) {
    throw Object.assign(new Error('A imagem do brasão excede o tamanho máximo permitido.'), { status: 400 });
  }

  return {
    name,
    lord: lord.slice(0, 80),
    motto: motto.slice(0, 160),
    seat: seat.slice(0, 80),
    regionId,
    locationId: locationId.slice(0, 60),
    crestUrl,
    playable: Boolean(body.playable),
    sovereign: Boolean(body.sovereign),
    requiresApproval: Boolean(body.requiresApproval),
    roleId,
    maxSlots,
    description: description.slice(0, 1200),
    previousLords: previousLords.slice(0, 600),
    slots: maxSlots > 0 ? slots || `${maxSlots} vagas` : slots.slice(0, 40),
    familyTree: familyTree.slice(0, 3000),
  };
}

function isLegacyDefaultSovereign(doc) {
  return (
    doc.sovereign === undefined &&
    !doc.locationId &&
    DEFAULT_RP_HOUSES.some((d) => d.name === doc.name && d.regionId === doc.regionId)
  );
}

function serializeDoc(doc) {
  const activeMembers = Array.isArray(doc.activeMembers) ? doc.activeMembers : [];
  const pendingMembers = Array.isArray(doc.pendingMembers) ? doc.pendingMembers : [];
  const pastReservations = Array.isArray(doc.pastReservations) ? doc.pastReservations : [];
  const computedOccupied = activeMembers.length + pendingMembers.length;
  const occupiedCount = typeof doc.occupiedCount === 'number' ? Math.max(doc.occupiedCount, computedOccupied) : computedOccupied;
  const maxSlots = typeof doc.maxSlots === 'number' && doc.maxSlots > 0 ? doc.maxSlots : parseMaxSlots(undefined, doc.slots);
  return {
    id: String(doc._id ?? doc.id),
    guildId: doc.guildId,
    name: doc.name,
    lord: doc.lord || '',
    motto: doc.motto || '',
    crestUrl: doc.crestUrl || '',
    regionId: doc.regionId,
    locationId: doc.locationId || '',
    seat: doc.seat || '',
    playable: Boolean(doc.playable),
    sovereign: doc.sovereign === undefined ? isLegacyDefaultSovereign(doc) : Boolean(doc.sovereign),
    requiresApproval: Boolean(doc.requiresApproval),
    roleId: doc.roleId || '',
    maxSlots,
    occupiedCount,
    availableSlots: maxSlots > 0 ? Math.max(0, maxSlots - occupiedCount) : null,
    activeMembers,
    pendingMembers,
    pastReservations,
    description: doc.description || '',
    previousLords: doc.previousLords || '',
    slots: formatSlotsLabel(occupiedCount, maxSlots, doc.slots || ''),
    familyTree: doc.familyTree || '',
  };
}

async function ensureSeeded(guildId) {
  if (seededGuilds.has(guildId)) return;
  const count = await RpHouse.countByGuild(guildId);
  if (count === 0) {
    await RpHouse.insertMany(
      DEFAULT_RP_HOUSES.map((h) => ({
        guildId,
        name: h.name,
        motto: h.motto,
        crestUrl: h.crestUrl,
        regionId: h.regionId,
        locationId: h.locationId || '',
        seat: h.seat,
        description: h.description || '',
        sovereign: Boolean(h.sovereign),
      })),
    );
    seededGuilds.add(guildId);
    return;
  }

  const existingWithoutCrest = await RpHouse.findWithoutCrest(guildId);
  for (const doc of existingWithoutCrest) {
    const match = DEFAULT_RP_HOUSES.find(
      (d) => (doc.locationId && d.locationId === doc.locationId) || (!doc.locationId && d.name === doc.name),
    );
    if (match?.crestUrl) {
      await RpHouse.updateById(doc.id, guildId, { crestUrl: match.crestUrl });
    }
  }

  await RpHouse.replaceCrestUrl(
    guildId,
    'https://wiki.geloefogo.com/images/d/d1/Casa_Baratheon_de_Pedra_do_Drag%C3%A3o.png',
    'https://wiki.geloefogo.com/images/5/54/Baratheon_Ponta_Tempestade.png',
  );
  await RpHouse.replaceCrestUrl(
    guildId,
    'https://wiki.geloefogo.com/images/c/c0/CLannister_de_Darry.png',
    'https://wiki.geloefogo.com/images/c/c1/CLannister_de_Rochedo_Casterly.png',
  );

  const vassalCount = await RpHouse.countVassalsByGuild(guildId);
  if (vassalCount === 0) {
    const defaultVassals = DEFAULT_RP_HOUSES.filter((h) => h.locationId);
    if (defaultVassals.length > 0) {
      await RpHouse.insertMany(
        defaultVassals.map((h) => ({
          guildId,
          name: h.name,
          motto: h.motto,
          crestUrl: h.crestUrl,
          regionId: h.regionId,
          locationId: h.locationId,
          seat: h.seat,
          description: h.description || '',
          sovereign: false,
        })),
      );
    }
  } else {
    for (const locId of EXTRA_DEFAULT_LOCATIONS) {
      const exists = await RpHouse.existsByLocation(guildId, locId);
      if (!exists) {
        const entry = DEFAULT_RP_HOUSES.find((h) => h.locationId === locId);
        if (entry) {
          await RpHouse.create({
            guildId,
            name: entry.name,
            motto: entry.motto,
            crestUrl: entry.crestUrl,
            regionId: entry.regionId,
            locationId: entry.locationId,
            seat: entry.seat,
            description: entry.description || '',
            sovereign: false,
          });
        }
      } else if (locId === 'plumm') {
        await RpHouse.updateSeatByLocation(guildId, 'plumm', 'Castelo Plumm', 'Colina Dourada');
      }
    }
  }
  seededGuilds.add(guildId);
}

async function listRpHouses(guildId) {
  if (!isDatabaseReady()) {
    return getMemoryGuildList(guildId).map(serializeDoc);
  }
  await ensureSeeded(guildId);
  const docs = await RpHouse.listByGuild(guildId);
  return docs.map(serializeDoc);
}

async function listPublicRpHouses(guildId = null) {
  if (!isDatabaseReady()) {
    if (guildId) return getMemoryGuildList(guildId).map(serializeDoc);
    const first = [...memoryStore.values()][0];
    return (first || DEFAULT_RP_HOUSES).map(serializeDoc);
  }
  const docs = await RpHouse.listByGuild(guildId);
  if (docs.length === 0) return DEFAULT_RP_HOUSES.map(serializeDoc);
  return docs.map(serializeDoc);
}

async function createRpHouse(body, guildId) {
  const data = validateRpHouseInput(body);
  if (!isDatabaseReady()) {
    const list = getMemoryGuildList(guildId);
    const item = { id: crypto.randomUUID(), guildId, ...data };
    list.push(item);
    persistFallbackStore();
    return serializeDoc(item);
  }
  await ensureSeeded(guildId);
  const created = await RpHouse.create({ guildId, ...data });
  return serializeDoc(created);
}

async function updateRpHouse(id, body, guildId) {
  const data = validateRpHouseInput(body);
  if (!isDatabaseReady()) {
    const list = getMemoryGuildList(guildId);
    const idx = list.findIndex((h) => String(h.id) === String(id));
    if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    list[idx] = { ...list[idx], ...data };
    persistFallbackStore();
    return serializeDoc(list[idx]);
  }
  const updated = await RpHouse.updateById(id, guildId, data);
  if (!updated) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
  return serializeDoc(updated);
}

async function deleteRpHouse(id, guildId) {
  if (!isDatabaseReady()) {
    const list = getMemoryGuildList(guildId);
    const idx = list.findIndex((h) => String(h.id) === String(id));
    if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    list.splice(idx, 1);
    persistFallbackStore();
    return;
  }
  const deleted = await RpHouse.deleteById(id, guildId);
  if (!deleted) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
}

async function getRpHouseById(guildId, houseId) {
  const id = String(houseId || '');
  if (!id) return null;
  if (!isDatabaseReady()) {
    const found = getMemoryGuildList(guildId).find((h) => String(h.id) === id);
    return found ? serializeDoc(found) : null;
  }
  await ensureSeeded(guildId);
  const doc = await RpHouse.findById(id, guildId);
  return doc ? serializeDoc(doc) : null;
}

async function setRpHouseRole(guildId, houseId, roleId) {
  const cleanRoleId = String(roleId || '').trim();
  if (cleanRoleId && !/^\d{17,20}$/.test(cleanRoleId)) {
    throw Object.assign(new Error('ID do cargo Discord inválido.'), { status: 400 });
  }
  if (!isDatabaseReady()) {
    const list = getMemoryGuildList(guildId);
    const idx = list.findIndex((h) => String(h.id) === String(houseId));
    if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    list[idx] = { ...list[idx], roleId: cleanRoleId };
    persistFallbackStore();
    return serializeDoc(list[idx]);
  }
  const updated = await RpHouse.updateById(houseId, guildId, { roleId: cleanRoleId });
  if (!updated) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
  return serializeDoc(updated);
}

async function listPlayableHouses(guildId) {
  const all = await listRpHouses(guildId);
  return all.filter((house) => house.playable);
}

function hasAvailableSlot(house) {
  if (!house?.playable) return false;
  if (!house.maxSlots || house.maxSlots <= 0) return true;
  return house.occupiedCount < house.maxSlots;
}

function getHouseLordMember(house) {
  if (!house) return null;
  const active = Array.isArray(house.activeMembers) ? house.activeMembers : [];
  const pending = Array.isArray(house.pendingMembers) ? house.pendingMembers : [];
  return active.find((m) => Boolean(m?.isLord)) || pending.find((m) => Boolean(m?.isLord)) || null;
}

function hasLordOccupied(house, { excludeUserId = '' } = {}) {
  if (!house) return false;
  const active = Array.isArray(house.activeMembers) ? house.activeMembers : [];
  const pending = Array.isArray(house.pendingMembers) ? house.pendingMembers : [];
  const memberHasLord =
    active.some((m) => Boolean(m?.isLord) && String(m.userId) !== String(excludeUserId)) ||
    pending.some((m) => Boolean(m?.isLord) && String(m.userId) !== String(excludeUserId));
  if (memberHasLord) return true;
  const ownLordEntry =
    excludeUserId &&
    (active.some((m) => Boolean(m?.isLord) && String(m.userId) === String(excludeUserId)) ||
      pending.some((m) => Boolean(m?.isLord) && String(m.userId) === String(excludeUserId)));
  if (ownLordEntry) return false;
  return Boolean(house.lord && String(house.lord).trim());
}

async function setRpHouseMaxSlots(guildId, houseId, maxSlots) {
  const cleanMax = Math.min(200, Math.max(0, Math.floor(Number(maxSlots) || 0)));
  return withKeyLock(`house:${guildId}:${houseId}`, async () => {
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      const idx = list.findIndex((h) => String(h.id) === String(houseId));
      if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
      const serialized = serializeDoc(list[idx]);
      list[idx] = {
        ...list[idx],
        maxSlots: cleanMax,
        slots: formatSlotsLabel(serialized.occupiedCount, cleanMax),
      };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    const doc = await RpHouse.findById(houseId, guildId);
    if (!doc) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    const serialized = serializeDoc(doc);
    const updated = await RpHouse.updateById(houseId, guildId, {
      maxSlots: cleanMax,
      slots: formatSlotsLabel(serialized.occupiedCount, cleanMax),
    });
    return serializeDoc(updated);
  });
}

async function setHouseMemberLordFlag({ guildId, houseId, userId, isLord }) {
  const wantLord = Boolean(isLord);
  return withKeyLock(`house:${guildId}:${houseId}`, async () => {
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      const idx = list.findIndex((h) => String(h.id) === String(houseId));
      if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
      const serialized = serializeDoc(list[idx]);
      if (wantLord && hasLordOccupied(serialized, { excludeUserId: userId })) {
        throw Object.assign(new Error('A vaga de **Lorde Soberano** desta casa já está ocupada.'), { status: 409 });
      }
      const nextActive = serialized.activeMembers.map((m) =>
        m.userId === userId ? { ...m, isLord: wantLord } : m,
      );
      const nextPending = serialized.pendingMembers.map((m) =>
        m.userId === userId ? { ...m, isLord: wantLord } : m,
      );
      list[idx] = { ...list[idx], activeMembers: nextActive, pendingMembers: nextPending };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    const doc = await RpHouse.findById(houseId, guildId);
    if (!doc) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    const serialized = serializeDoc(doc);
    if (wantLord && hasLordOccupied(serialized, { excludeUserId: userId })) {
      throw Object.assign(new Error('A vaga de **Lorde Soberano** desta casa já está ocupada.'), { status: 409 });
    }
    const nextActive = (doc.activeMembers || []).map((m) =>
      m.userId === userId ? { ...m, isLord: wantLord } : m,
    );
    const nextPending = (doc.pendingMembers || []).map((m) =>
      m.userId === userId ? { ...m, isLord: wantLord } : m,
    );
    const updated = await RpHouse.updateById(houseId, guildId, {
      activeMembers: nextActive,
      pendingMembers: nextPending,
    });
    return serializeDoc(updated);
  });
}

async function reserveHouseSlot({ guildId, houseId, userId, sheetId, characterName, expiresAt = null }) {
  return withKeyLock(`house:${guildId}:${houseId}`, async () => {
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      const idx = list.findIndex((h) => String(h.id) === String(houseId));
      if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
      const house = list[idx];
      const serialized = serializeDoc(house);
      if (!serialized.playable) {
        throw Object.assign(new Error('Esta casa não está marcada como jogável.'), { status: 400 });
      }
      const alreadyIn =
        serialized.activeMembers.some((m) => m.userId === userId) ||
        serialized.pendingMembers.some((m) => m.userId === userId);
      if (alreadyIn) {
        throw Object.assign(new Error('Você já ocupa ou reserva uma vaga nesta casa.'), { status: 409 });
      }
      if (!hasAvailableSlot(serialized)) {
        throw Object.assign(new Error('As vagas desta casa esgotaram.'), { status: 409 });
      }
      const nextPending = [
        ...serialized.pendingMembers,
        { userId, sheetId: String(sheetId), characterName, reservedAt: new Date().toISOString(), expiresAt },
      ];
      const occupiedCount = serialized.activeMembers.length + nextPending.length;
      list[idx] = {
        ...house,
        maxSlots: serialized.maxSlots,
        pendingMembers: nextPending,
        activeMembers: serialized.activeMembers,
        pastReservations: serialized.pastReservations,
        occupiedCount,
        slots: formatSlotsLabel(occupiedCount, serialized.maxSlots, house.slots),
      };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    await ensureSeeded(guildId);
    const current = await RpHouse.findById(houseId, guildId);
    if (!current) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    const serialized = serializeDoc(current);
    if (!serialized.playable) {
      throw Object.assign(new Error('Esta casa não está marcada como jogável.'), { status: 400 });
    }

    const updated = await RpHouse.reserveSlotRpc({
      guildId,
      houseId,
      userId,
      sheetId: String(sheetId),
      characterName,
      expiresAt,
      effectiveMax: serialized.maxSlots,
    });
    return serializeDoc(updated);
  });
}

async function confirmHouseMember({ guildId, houseId, userId, sheetId, characterName, title, isLord = undefined }) {
  return withKeyLock(`house:${guildId}:${houseId}`, async () => {
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      const idx = list.findIndex((h) => String(h.id) === String(houseId));
      if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
      const house = list[idx];
      const serialized = serializeDoc(house);
      const prevEntry =
        serialized.pendingMembers.find((m) => m.userId === userId) ||
        serialized.activeMembers.find((m) => m.userId === userId);
      const resolvedIsLord = typeof isLord === 'boolean' ? isLord : Boolean(prevEntry?.isLord);
      const nextPending = serialized.pendingMembers.filter((m) => m.userId !== userId);
      const nextActive = [
        ...serialized.activeMembers.filter((m) => m.userId !== userId),
        {
          userId,
          sheetId: String(sheetId),
          characterName,
          title: title || '',
          isLord: resolvedIsLord,
          joinedAt: new Date().toISOString(),
        },
      ];
      const occupiedCount = nextActive.length + nextPending.length;
      list[idx] = {
        ...house,
        pendingMembers: nextPending,
        activeMembers: nextActive,
        occupiedCount,
        slots: formatSlotsLabel(occupiedCount, serialized.maxSlots, house.slots),
      };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    const doc = await RpHouse.findById(houseId, guildId);
    if (!doc) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    const prevEntry =
      (doc.pendingMembers || []).find((m) => m.userId === userId) ||
      (doc.activeMembers || []).find((m) => m.userId === userId);
    const resolvedIsLord = typeof isLord === 'boolean' ? isLord : Boolean(prevEntry?.isLord);
    const nextPending = (doc.pendingMembers || []).filter((m) => m.userId !== userId);
    const nextActive = [
      ...(doc.activeMembers || []).filter((m) => m.userId !== userId),
      {
        userId,
        sheetId: String(sheetId),
        characterName,
        title: title || '',
        isLord: resolvedIsLord,
        joinedAt: new Date().toISOString(),
      },
    ];
    const occupiedCount = nextActive.length + nextPending.length;
    const effectiveMax = doc.maxSlots > 0 ? doc.maxSlots : parseMaxSlots(undefined, doc.slots);
    const updated = await RpHouse.updateById(houseId, guildId, {
      pendingMembers: nextPending,
      activeMembers: nextActive,
      occupiedCount,
      maxSlots: effectiveMax,
      slots: formatSlotsLabel(occupiedCount, effectiveMax, doc.slots),
    });
    return serializeDoc(updated);
  });
}

async function releaseHouseSlot({ guildId, houseId, userId, characterName = '', reason = '', archiveToPast = true }) {
  return withKeyLock(`house:${guildId}:${houseId}`, async () => {
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      const idx = list.findIndex((h) => String(h.id) === String(houseId));
      if (idx === -1) return null;
      const house = list[idx];
      const serialized = serializeDoc(house);
      const existing =
        serialized.activeMembers.find((m) => m.userId === userId) ||
        serialized.pendingMembers.find((m) => m.userId === userId);
      const nextPending = serialized.pendingMembers.filter((m) => m.userId !== userId);
      const nextActive = serialized.activeMembers.filter((m) => m.userId !== userId);
      const nextPast = [...serialized.pastReservations];
      if (archiveToPast && (existing || characterName)) {
        nextPast.unshift({
          userId,
          characterName: characterName || existing?.characterName || '',
          reason: reason || 'encerrado',
          endedAt: new Date().toISOString(),
        });
      }
      const occupiedCount = nextActive.length + nextPending.length;
      list[idx] = {
        ...house,
        pendingMembers: nextPending,
        activeMembers: nextActive,
        pastReservations: nextPast.slice(0, 50),
        occupiedCount,
        slots: formatSlotsLabel(occupiedCount, serialized.maxSlots, house.slots),
      };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    const doc = await RpHouse.findById(houseId, guildId);
    if (!doc) return null;
    const existing =
      (doc.activeMembers || []).find((m) => m.userId === userId) ||
      (doc.pendingMembers || []).find((m) => m.userId === userId);
    const nextPending = (doc.pendingMembers || []).filter((m) => m.userId !== userId);
    const nextActive = (doc.activeMembers || []).filter((m) => m.userId !== userId);
    let nextPast = doc.pastReservations || [];
    if (archiveToPast && (existing || characterName)) {
      nextPast = [
        {
          userId,
          characterName: characterName || existing?.characterName || '',
          reason: reason || 'encerrado',
          endedAt: new Date().toISOString(),
        },
        ...nextPast,
      ].slice(0, 50);
    }
    const occupiedCount = nextActive.length + nextPending.length;
    const effectiveMax = doc.maxSlots > 0 ? doc.maxSlots : parseMaxSlots(undefined, doc.slots);
    const updated = await RpHouse.updateById(houseId, guildId, {
      pendingMembers: nextPending,
      activeMembers: nextActive,
      pastReservations: nextPast,
      occupiedCount,
      maxSlots: effectiveMax,
      slots: formatSlotsLabel(occupiedCount, effectiveMax, doc.slots),
    });
    return serializeDoc(updated);
  });
}

async function reconcileHouseCounters(guildId, sheets = []) {
  return withKeyLock(`reconcile:${guildId}`, async () => {
    const houses = await listRpHouses(guildId);
    const byHouse = new Map(houses.map((h) => [h.id, { active: [], pending: [] }]));

    for (const sheet of sheets) {
      const bucket = byHouse.get(String(sheet.houseId));
      if (!bucket) continue;
      if (sheet.status === 'ATIVA' || sheet.status === 'EM_REVISAO') {
        bucket.active.push({
          userId: sheet.userId,
          sheetId: String(sheet._id ?? sheet.id),
          characterName: sheet.identity?.name || '',
          title: sheet.classification?.title || '',
          isLord: Boolean(sheet.wantsSovereign),
          joinedAt: sheet.reviewedAt || sheet.updatedAt || new Date(),
        });
      } else if (
        sheet.status === 'PETICAO_PENDENTE' ||
        sheet.status === 'RASCUNHO' ||
        sheet.status === 'EM_ANALISE' ||
        sheet.status === 'AJUSTES_SOLICITADOS'
      ) {
        bucket.pending.push({
          userId: sheet.userId,
          sheetId: String(sheet._id ?? sheet.id),
          characterName: sheet.identity?.name || '',
          isLord: Boolean(sheet.wantsSovereign),
          reservedAt: sheet.createdAt || new Date(),
          expiresAt: sheet.reservationExpiresAt || null,
        });
      }
    }

    let updatedCount = 0;
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      for (let i = 0; i < list.length; i += 1) {
        const h = list[i];
        const bucket = byHouse.get(String(h.id)) || { active: [], pending: [] };
        const occupied = bucket.active.length + bucket.pending.length;
        const maxSlots = typeof h.maxSlots === 'number' && h.maxSlots > 0 ? h.maxSlots : parseMaxSlots(undefined, h.slots);
        list[i] = {
          ...h,
          activeMembers: bucket.active,
          pendingMembers: bucket.pending,
          occupiedCount: occupied,
          maxSlots,
          slots: formatSlotsLabel(occupied, maxSlots, h.slots),
        };
        updatedCount += 1;
      }
      persistFallbackStore();
      return updatedCount;
    }

    for (const h of houses) {
      const bucket = byHouse.get(h.id) || { active: [], pending: [] };
      const occupied = bucket.active.length + bucket.pending.length;
      await RpHouse.updateById(h.id, guildId, {
        activeMembers: bucket.active,
        pendingMembers: bucket.pending,
        occupiedCount: occupied,
        slots: formatSlotsLabel(occupied, h.maxSlots, h.slots),
      });
      updatedCount += 1;
    }
    return updatedCount;
  });
}

module.exports = {
  isDatabaseReady,
  listRpHouses,
  listPublicRpHouses,
  listPlayableHouses,
  getRpHouseById,
  hasAvailableSlot,
  hasLordOccupied,
  getHouseLordMember,
  setHouseMemberLordFlag,
  formatSlotsLabel,
  createRpHouse,
  updateRpHouse,
  setRpHouseRole,
  setRpHouseMaxSlots,
  deleteRpHouse,
  reserveHouseSlot,
  confirmHouseMember,
  releaseHouseSlot,
  reconcileHouseCounters,
};
