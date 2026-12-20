const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isDatabaseReady } = require('../config/database');
const { RpHouse } = require('../models/RpHouse');
const { withKeyLock } = require('./rpMutex');

const FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'rp-houses.json');
const DEFAULT_HOUSE_MEMBER_SLOTS = 3;
const DEFAULT_HOUSE_SOVEREIGN_SLOTS = 1;
const DEFAULT_HOUSE_MAX_SLOTS = DEFAULT_HOUSE_MEMBER_SLOTS + DEFAULT_HOUSE_SOVEREIGN_SLOTS;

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
  {
    id: 'default-stark',
    name: "Casa Stark",
    motto: "O Inverno Está Chegando",
    crestUrl: "https://wiki.geloefogo.com/images/d/d9/Stark_de_Winterfell.png",
    regionId: 'stark',
    locationId: '',
    seat: "Winterfell",
    description: "Grande Casa de Westeros e principal casa nobre do Norte, com sede na antiga fortaleza de Winterfell. Antigos Reis do Inverno descendentes dos Primeiros Homens, governam como Protetores do Norte sob o brasão do lobo gigante cinzento correndo em campo branco e o lema \"O Inverno Está Chegando\", um aviso solene mais do que um grito de guerra.",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-arryn',
    name: "Casa Arryn",
    motto: "Tão Alto Como a Honra",
    crestUrl: "https://wiki.geloefogo.com/images/9/95/Casa_Arryn_do_Ninho_da_%C3%81guia.png",
    regionId: 'arryn',
    locationId: '',
    seat: "Ninho da Águia",
    description: "Grande Casa de Westeros e principal casa nobre do Vale, com sede no inexpugnável Ninho da Águia e morada de inverno nos Portões da Lua, ambos erguidos na Lança do Gigante. De pura ascendência Ândala, ostentam o falcão e o quarto crescente brancos em campo azul-celeste sob o lema \"Tão Alto Como a Honra\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-tully',
    name: "Casa Tully",
    motto: "Família, Dever, Honra",
    crestUrl: "https://wiki.geloefogo.com/images/7/7f/Tully_de_Correrrio.png",
    regionId: 'tully',
    locationId: '',
    seat: "Correrrio",
    description: "Grande Casa de Westeros e Senhores Supremos do Tridente, governando as Terras Fluviais a partir da fortaleza de Correrrio. Seu brasão ostenta uma truta prateada saltando sobre um campo listrado em azul e vermelho-barro, guiada pelo lema \"Família, Dever, Honra\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-greyjoy',
    name: "Casa Greyjoy",
    motto: "Nós Não Semeamos",
    crestUrl: "https://wiki.geloefogo.com/images/4/42/Greyjoy_de_Pyke.png",
    regionId: 'greyjoy',
    locationId: '',
    seat: "Pyke",
    description: "Grande Casa de Westeros e governante das Ilhas de Ferro, uma coletânea pedregosa e sombria de ilhas na costa oeste, a partir do castelo insular de Pyke. Senhores dos homens de ferro, ostentam a lula gigante dourada em campo negro e o lema \"Nós Não Semeamos\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-lannister',
    name: "Casa Lannister",
    motto: "Ouça-me Rugir!",
    crestUrl: "https://wiki.geloefogo.com/images/c/c1/CLannister_de_Rochedo_Casterly.png",
    regionId: 'lannister',
    locationId: '',
    seat: "Rochedo Casterly",
    description: "Grande Casa de Westeros, Protetores do Oeste e a família mais rica das Terras Ocidentais, com sede em Rochedo Casterly e ramo cadete em Lannisporto. Descendentes de Lann, o Esperto, e antigos Reis do Rochedo, ostentam o leão dourado em campo carmesim sob o lema \"Ouça-me Rugir!\", além do célebre ditado \"Um Lannister sempre paga suas dívidas\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-targaryen',
    name: "Casa Targaryen",
    motto: "Fogo e Sangue",
    crestUrl: "https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png",
    regionId: 'targaryen',
    locationId: '',
    seat: "Porto Real",
    description: "Dinastia real descendente dos antigos senhores de dragões da Antiga Valíria que escapou da Perdição em Pedra do Dragão e unificou Westeros na Guerra da Conquista. Governam os Sete Reinos a partir da Fortaleza Vermelha, em Porto Real, sob o estandarte do dragão vermelho de três cabeças em campo negro e o lema \"Fogo e Sangue\".",
    sovereign: true,
    isRoyal: true,
    isDefault: true,
  },
  {
    id: 'default-tyrell',
    name: "Casa Tyrell",
    motto: "Crescendo Fortes",
    crestUrl: "https://wiki.geloefogo.com/images/2/24/Tyrell_de_Fortaleza_das_%C3%81guas_Claras.png",
    regionId: 'tyrell',
    locationId: '',
    seat: "Jardim de Cima",
    description: "Grande Casa de Westeros, Senhores Supremos da Campina, Defensores das Marcas, Supremos Marechais da Campina e Protetores do Sul, com sede em Jardim de Cima, coração da cavalaria. Detentores de vasta riqueza agrícola e do maior exército dos Sete Reinos, ostentam a rosa dourada em campo verde-relva sob o lema \"Crescendo Fortes\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-baratheon',
    name: "Casa Baratheon",
    motto: "Nossa é a Fúria",
    crestUrl: "https://wiki.geloefogo.com/images/5/54/Baratheon_Ponta_Tempestade.png",
    regionId: 'baratheon',
    locationId: '',
    seat: "Ponta Tempestade",
    description: "Grande Casa de Westeros e principal casa das Terras da Tempestade, com sede em Ponta Tempestade, antigo castelo erguido pelos Reis da Tempestade. Conhecidos pela estatura imponente, cabelos negros, olhos azuis e temperamento impetuoso, ostentam o veado coroado negro em campo dourado sob o lema \"Nossa é a Fúria\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-martell',
    name: "Casa Martell",
    motto: "Insubmissos, Não Curvados, Não Quebrados",
    crestUrl: "https://wiki.geloefogo.com/images/2/2d/Martell_de_Lan%C3%A7assolar.png",
    regionId: 'martell',
    locationId: '',
    seat: "Lançassolar",
    description: "Grande Casa de Westeros — formalmente Casa Nymeros Martell — e governante de Dorne a partir de Lançassolar. Surgida da união do Rei Mors Martell com a rainha roinar Nymeria, combina a lança dourada perfurando o sol vermelho em campo laranja sob o lema \"Insubmissos, Não Curvados, Não Quebrados\".",
    sovereign: true,
    isDefault: true,
  },
  {
    id: 'default-umber',
    name: "Casa Umber",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/3/33/Umber_da_%C3%9Altima_Lareira.png",
    regionId: 'stark',
    locationId: 'umber',
    seat: "Última Lareira",
    description: "Poderosa casa nobre do Norte juramentada a Winterfell, com sede na Última Lareira, próxima à Muralha. Conhecidos pelo porte gigantesco, barbas espessas e temperamento turbulento, ostentam um gigante rugindo vestido de peles com correntes prateadas partidas em campo vermelho-fogo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-karstark',
    name: "Casa Karstark",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/a0/Karstark_de_Karhold.gif",
    regionId: 'stark',
    locationId: 'karstark',
    seat: "Karhold",
    description: "Antiga casa nobre do Norte e ramificação cadete da própria Casa Stark, com sede em Karhold. Homens grandes, ferozes e barbudos, envoltos em mantos de peles de focas, ursos e lobos, ostentam o sol branco em campo negro sob o lema \"O Sol do Inverno\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-bolton',
    name: "Casa Bolton",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/76/Bolton.png",
    regionId: 'stark',
    locationId: 'bolton',
    seat: "Forte do Pavor",
    description: "Antiga e temida casa nobre do Norte descendente dos Primeiros Homens desde a Era dos Heróis, com sede no Forte do Pavor. Históricos rivais dos Stark célebres pela prática de esfolar inimigos, ostentam o homem esfolado vermelho em campo rosa, o lema \"Nossas Lâminas São Afiadas\" e o ditado \"Um homem esfolado não guarda segredos\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-mormont',
    name: "Casa Mormont",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/79/Mormont_da_Ilha_dos_Ursos.gif",
    regionId: 'stark',
    locationId: 'mormont',
    seat: "Ilha dos Ursos",
    description: "Antiga, orgulhosa e honrada casa nobre do Norte, vassala da Casa Stark. Receberam do Rei Rodrik Stark a posse da isolada Ilha dos Ursos, no extremo norte da Baía de Gelo, preservando rígida tradição guerreira sob o brasão do urso negro em pé em campo verde e o lema \"Aqui Permanecemos\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-glover',
    name: "Casa Glover",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/a0/Glover_de_Bosque_Profundo.png",
    regionId: 'stark',
    locationId: 'glover',
    seat: "Bosque Profundo",
    description: "Casa nobre de grau magistral do Norte, juramentada à Casa Stark, com sede em Bosque Profundo. A maior parte de seus domínios estende-se pela vasta Mata de Lobos, e seu brasão exibe um punho prateado em campo vermelho.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-tallhart',
    name: "Casa Tallhart",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/b/b1/Tallhart_da_Pra%C3%A7a_de_Torrhen.gif",
    regionId: 'stark',
    locationId: 'tallhart',
    seat: "Praça de Torrhen",
    description: "Casa nobre de grau magistral do Norte, juramentada a Winterfell, com sede na Praça de Torrhen, a sudoeste da capital nortenha. Seu brasão apresenta três árvores sentinelas verdes em campo marrom, associadas ao lema \"Orgulhoso e Livre\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-cerwyn',
    name: "Casa Cerwyn",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/b/b0/Cerwyn_de_Castelo_Cerwyn.gif",
    regionId: 'stark',
    locationId: 'cerwyn',
    seat: "Castelo Cerwyn",
    description: "Tradicional casa nobre do Norte e uma das vassalas mais próximas da Casa Stark, sediada no Castelo Cerwyn, a apenas meio dia de viagem de Winterfell. Seu brasão ostenta um machado de batalha negro em campo branco, ligado ao lema \"Amolado e Pronto\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-hornwood',
    name: "Casa Hornwood",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/6/63/Hornwood_de_Hornwood.gif",
    regionId: 'stark',
    locationId: 'hornwood',
    seat: "Hornwood",
    description: "Casa nobre do Norte sediada em Hornwood, cujos domínios incluem a floresta de Hornwood e fazem fronteira com as terras das casas Bolton e Manderly. Seu brasão ostenta um alce negro em campo laranja-escuro sob o lema \"Justos na Fúria\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-manderly',
    name: "Casa Manderly",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/0/0a/Manderly_de_Porto_Branco.png",
    regionId: 'stark',
    locationId: 'manderly',
    seat: "Porto Branco",
    description: "Riquíssima casa nobre do Norte, originária das margens do rio Vago na Campina e acolhida pelos Stark há séculos. Única grande casa nortenha adepta da Fé dos Sete, governa Porto Branco — a única cidade e principal porto naval do Norte — sob o brasão do tritão branco de tridente negro em campo azul-verde.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-dustin',
    name: "Casa Dustin",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/0/0f/Dustin_de_Vila_Acidentada.gif",
    regionId: 'stark',
    locationId: 'dustin',
    seat: "Vila Acidentada",
    description: "Antiga e influente casa nobre do Norte juramentada à Casa Stark, com sede no Solar Acidentado, em Vila Acidentada. Reivindicando descendência do Primeiro Rei e dos antigos Reis das Terras Acidentadas, ostenta dois machados longos enferrujados cruzados com uma coroa negra entre as pontas em campo amarelo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-ryswell',
    name: "Casa Ryswell",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/4e/Ryswell_dos_Regatos.png",
    regionId: 'stark',
    locationId: 'ryswell',
    seat: "Os Regatos",
    description: "Poderosa casa nobre do Norte cujas extensas terras situam-se entre as Terras Acidentadas e a Costa Pedregosa, com sede em Os Regatos. Seu brasão exibe uma cabeça de cavalo negra de olhos e crina vermelhos em campo bronze, frequentemente variada em cor pelos membros da família.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-flint',
    name: "Casa Flint",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/b/b9/Flint_do_Dedo_de_Pederneira.gif",
    regionId: 'stark',
    locationId: 'flint',
    seat: "Dedo de Pederneira",
    description: "Antiga família nortenha dividida em ramos como os Flint da Montanha da Pedra Partida, de Atalaia da Viúva e do Dedo de Pederneira. Com sede no Dedo de Pederneira, este ramo ostenta em seu brasão uma mão de pedra sobre um manto cinzento em campo raiado de negro e cinza.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-reed',
    name: "Casa Reed",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/0/0e/Reed_da_Atalaia_da_%C3%81gua_Cinzenta.png",
    regionId: 'stark',
    locationId: 'reed',
    seat: "Atalaia da Água Cinzenta",
    description: "Casa nobre do Norte juramentada aos Stark desde os tempos dos Reis do Norte, com sede na Atalaia da Água Cinzenta. Governantes dos esquivos cranogmanos dos pântanos e brejos do Gargalo, ostentam um lagarto-leão negro em campo verde-musgo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-royce',
    name: "Casa Royce",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/52/Royce-de_Pedrarruna.png",
    regionId: 'arryn',
    locationId: 'royce',
    seat: "Pedrarruna",
    description: "Uma das mais antigas e poderosas casas vassalas da Casa Arryn, sediada no castelo costeiro de Pedrarruna junto ao Mar Estreito, além de manter um ramo nos Portões da Lua. Descendentes dos Primeiros Homens, ostentam seixos cinzentos em campo laranja com borda de runas brônzeas e o lema \"Nós Lembramos\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-corbray',
    name: "Casa Corbray",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/a0/Corbray_de_Lar_do_Cora%C3%A7%C3%A3o.png",
    regionId: 'arryn',
    locationId: 'corbray',
    seat: "Lar do Coração",
    description: "Tradicional e antiga casa nobre do Vale, sediada em Lar do Coração, respeitada por sua linhagem apesar dos recursos modestos. Guardiã da espada ancestral de aço valiriano Senhora Desespero, ostenta três corvos negros em voo carregando corações vermelhos nas garras em campo branco.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-baelish',
    name: "Casa Baelish",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/e/e5/Baelish-dos-Dedos.png",
    regionId: 'arryn',
    locationId: 'baelish',
    seat: "Os Dedos",
    description: "Pequena e recente casa nobre do Vale sediada no menor dos Dedos, originária de um mercenário bravosiano trazido a serviço da Casa Corbray. Seu brasão exibe a cabeça de pedra cinzenta do Titã de Bravos com olhos ardentes em campo verde-claro.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-hunter',
    name: "Casa Hunter",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/1/1a/Hunter_de_Solar_de_Longarco.png",
    regionId: 'arryn',
    locationId: 'hunter',
    seat: "Salão do Arco Longo",
    description: "Uma das mais fortes casas vassalas da Casa Arryn, sediada em Solar de Longarco (Salão do Arco Longo), na porção leste do Vale. Seu brasão apresenta cinco setas prateadas cruzadas em campo marrom.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-waynwood',
    name: "Casa Waynwood",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/c/c9/Waynwood_de_Ferrobles.png",
    regionId: 'arryn',
    locationId: 'waynwood',
    seat: "Ferrocarvalho",
    description: "Uma das grandes e respeitadas casas nobres do Vale de Arryn, com sede em Ferrocarvalho (Ferrobles). Reconhecidos por manter a cerimônia e a etiqueta mesmo em ocasiões informais, ostentam uma roda quebrada negra em campo verde.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-redfort',
    name: "Casa Redfort",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/f/ff/Redfort_de_Forte_Vermelho.png",
    regionId: 'arryn',
    locationId: 'redfort',
    seat: "Forte Vermelho",
    description: "Antiga casa nobre do Vale sediada em Forte Vermelho, cuja ascendência remonta aos Primeiros Homens que habitavam a região antes da chegada dos Ândalos. Seu brasão apresenta muralhas de castelo vermelhas sobre campo branco com borda rubra, associadas ao lema \"Tão Forte Como Pedra\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-grafton',
    name: "Casa Grafton",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/2/2e/Grafton_de_Vila_Gaivota.png",
    regionId: 'arryn',
    locationId: 'grafton',
    seat: "Vila Gaivota",
    description: "Influente casa nobre do Vale de Arryn, senhora de Vila Gaivota, cidade populosa e o mais importante porto comercial da região no Mar Estreito. Seu brasão ostenta uma torre ardente amarela sobre campo dividido de negro e vermelho vivo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-belmore',
    name: "Casa Belmore",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/f/fc/Belmore_de_Cantoforte.png",
    regionId: 'arryn',
    locationId: 'belmore',
    seat: "Cantoforte",
    description: "Uma das mais poderosas casas nobres do Vale de Arryn, sediada na fortaleza de Cantoforte. Seu brasão exibe seis sinos prateados dispostos em 3, 2 e 1 sobre campo púrpura.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-frey',
    name: "Casa Frey",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/48/Frey_das_G%C3%AAmeas.png",
    regionId: 'tully',
    locationId: 'frey',
    seat: "As Gêmeas",
    description: "Rica e estratégica casa nobre das Terras Fluviais, detentora do título de Senhores da Travessia. Sua sede, As Gêmeas, consiste em dois castelos erguidos nas margens opostas do Ramo Verde do Tridente ligados por uma ponte vital, retratados como duas torres azuis unidas por ponte em campo cinza-prateado.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-mallister',
    name: "Casa Mallister",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/7f/Mallister_de_Guardamar.png",
    regionId: 'tully',
    locationId: 'mallister',
    seat: "Guardamar",
    description: "Uma das mais proeminentes casas nobres das Terras Fluviais, sediada em Guardamar, fortaleza erguida antes da Conquista para proteger a costa contra saqueadores das Ilhas de Ferro. Sempre vigilantes contra os homens de ferro, ostentam uma águia prateada em campo roxo sob o lema \"Acima do Resto\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-blackwood',
    name: "Casa Blackwood",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/8/84/Blackwood_do_Solar_de_Corvarbor.png",
    regionId: 'tully',
    locationId: 'blackwood',
    seat: "Solar de Corvarbor",
    description: "Antiga casa das Terras Fluviais juramentada à Casa Tully, com sede no Solar de Corvarbor, ao norte do Ramo Vermelho. Antigos reis da Era dos Heróis que mantêm vastos domínios e uma rixa secular com a Casa Bracken, ostentam um represeiro morto num escudo negro cercado de corvos em campo vermelho.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-bracken',
    name: "Casa Bracken",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/8/8a/Bracken_de_Barreira_de_Pedra.png",
    regionId: 'tully',
    locationId: 'bracken',
    seat: "Barreira de Pedra",
    description: "Antiga casa das Terras Fluviais com sangue dos Primeiros Homens, sediada em Barreira de Pedra ao longo do Ramo Vermelho. Antigos reis e rivais históricos da Casa Blackwood desde a Era dos Heróis, comandam terras extensas sob o brasão do garanhão vermelho em escudo dourado sobre campo marrom.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-whent',
    name: "Casa Whent",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/f/f6/Whent_de_Harrenhall.png",
    regionId: 'tully',
    locationId: 'whent',
    seat: "Harrenhal",
    description: "Casa nobre das Terras Fluviais que sucedeu a Casa Lothston como senhora do colossal castelo de Harrenhal e de suas férteis terras adjacentes. Seu brasão ostenta nove morcegos negros dispostos em formação 4-3-2 sobre campo amarelo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-vance',
    name: "Casa Vance",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/1/13/CVance_de_Atranta.png",
    regionId: 'tully',
    locationId: 'vance',
    seat: "Descanso do Viajante",
    description: "Antiga casa nobre das Terras Fluviais descendente dos conquistadores Ândalos, dividida em dois ramos tradicionais: Descanso do Viajante (Pouso do Viajante) e Atranta. Seu brasão aquartelado combina o dragão negro em campo branco às insígnias próprias de cada ramo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-piper',
    name: "Casa Piper",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/e/e3/Piper_de_Donzelarosa.png",
    regionId: 'tully',
    locationId: 'piper',
    seat: "Donzela Rosa",
    description: "Tradicional casa nobre das Terras Fluviais, sediada no castelo de Donzela Rosa. Seu brasão ostenta uma donzela rosa coberta por panos brancos em campo azul, guiada pelo lema \"Bravos e Belos\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-darry',
    name: "Casa Darry",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/40/Darry_de_Darry.png",
    regionId: 'tully',
    locationId: 'darry',
    seat: "Castelo Darry",
    description: "Antiga casa nobre das Terras Fluviais, vassala da Casa Tully e historicamente fiel à Coroa, sediada no Castelo Darry. Seu brasão ostenta um lavrador negro em campo marrom.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-mooton',
    name: "Casa Mooton",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/8/8d/Mooton_de_Lagoa_da_Donzela.png",
    regionId: 'tully',
    locationId: 'mooton',
    seat: "Lagoa da Donzela",
    description: "Rica e poderosa casa nobre das Terras Fluviais, senhora do porto de Lagoa da Donzela, importante centro comercial da Baía dos Caranguejos ligado às lendas de Florian e Jonquil. Seu brasão ostenta um salmão vermelho em campo branco com orla dourada sob o lema \"Sabedoria e Força\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-harlaw',
    name: "Casa Harlaw",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/d/d9/Harlaw_de_Dez_Torres.png",
    regionId: 'greyjoy',
    locationId: 'harlaw',
    seat: "Dez Torres",
    description: "Uma das mais ricas e poderosas casas das Ilhas de Ferro, governando toda a populosa ilha de Harlaw a partir de Dez Torres e de seus ramos vassalos. Suseranos das casas Volmark, Stonetree, Myre e Kenning, ostentam a foice prateada em campo negro.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-goodbrother',
    name: "Casa Goodbrother",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/3/3c/Goodbrother_de_Cornartelo.png",
    regionId: 'greyjoy',
    locationId: 'goodbrother',
    seat: "Chifre de Martelo",
    description: "Poderosa e ramificada casa nobre das Ilhas de Ferro, com sede principal em Chifre de Martelo (Cornartelo), nos Montes Pedradura da ilha de Grande Wyk. Diferentemente de outros homens de ferro, extraem seu sustento sobretudo das minas do interior e ostentam um berrante de guerra negro e dourado em campo vermelho.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-botley',
    name: "Casa Botley",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/6/68/Botley_de_Fidalporto.png",
    regionId: 'greyjoy',
    locationId: 'botley',
    seat: "Portolorde",
    description: "Tradicional casa nobre das Ilhas de Ferro sediada no porto comercial de Portolorde (Fidalporto), localizado na ilha de Pyke no lado oposto à fortaleza da Casa Greyjoy. Seu brasão ostenta um cardume de peixes prateados sobre um mar verde-pálido.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-blacktyde',
    name: "Casa Blacktyde",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/2/21/Blacktyde_de_Pretamare.png",
    regionId: 'greyjoy',
    locationId: 'blacktyde',
    seat: "Maré Negra",
    description: "Uma das mais nobres casas das Ilhas de Ferro e proeminente vassala dos Greyjoy, governando a ilha de Maré Negra (Pretamaré) a partir do Castelo Blacktyde. Seu brasão apresenta veiros verdes e negros.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-banefort',
    name: "Casa Banefort",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/9/92/Banefort_de_Forte_Desgra%C3%A7a.png",
    regionId: 'lannister',
    locationId: 'banefort',
    seat: "Forte do Terror",
    description: "Antiga casa nobre das Terras Ocidentais sediada em Forte do Terror (Forte Desgraça). Descendentes dos Primeiros Homens que governaram na Era dos Heróis como os Reis Encapuzados antes de se submeterem aos Lannister, ostentam um homem encapuzado negro em campo cinza dentro de uma borda ardente.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-westerling',
    name: "Casa Westerling",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/70/Westerling_do_Despenhadeiro.png",
    regionId: 'lannister',
    locationId: 'westerling',
    seat: "O Penhasco",
    description: "Antiga e renomada casa nobre das Terras Ocidentais, descendente dos Primeiros Homens e juramentada à Casa Lannister, com sede em O Penhasco (Despenhadeiro). Outrora unida por matrimônio aos Reis do Rochedo e aos Targaryen, ostenta seis conchas brancas em campo de areia amarela sob o lema \"Honra, Não Honras\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-marbrand',
    name: "Casa Marbrand",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/d/dc/Marbrand_de_Cinzamarca.png",
    regionId: 'lannister',
    locationId: 'marbrand',
    seat: "Marcacinza",
    description: "Nobre casa das Terras Ocidentais juramentada a Rochedo Casterly, sediada em Marcacinza (Cinzamarca), em região montanhosa próxima às nascentes do rio Pedregoso. Seu brasão exibe uma árvore ardente em laranja e fumaça, associada ao lema \"Ardendo\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-lefford',
    name: "Casa Lefford",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/af/Lefford_do_Dente_Dourado.png",
    regionId: 'lannister',
    locationId: 'lefford',
    seat: "Dente Dourado",
    description: "Casa nobre das Terras Ocidentais subordinada à Casa Lannister, sediada na fortaleza de Dente Dourado, que controla a principal entrada leste para o oeste. Seu brasão ostenta uma pilha de ouro em campo azul com um sol brilhando no cantão esquerdo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-brax',
    name: "Casa Brax",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/8/8d/Brax_de_Valecorno.png",
    regionId: 'lannister',
    locationId: 'brax',
    seat: "Vale do Chifre",
    description: "Uma das principais casas vassalas da Casa Lannister nas Terras Ocidentais, sediada na fortaleza de Vale do Chifre (Valecorno). Seu brasão ostenta um unicórnio púrpura em campo prateado.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-lydden',
    name: "Casa Lydden",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/73/Lydenn_de_Covafunda.png",
    regionId: 'lannister',
    locationId: 'lydden',
    seat: "Covil Profundo",
    description: "Tradicional casa nobre das Terras Ocidentais, vassala da Casa Lannister de Rochedo Casterly, com sede em Covil Profundo (Covafunda). Seu brasão ostenta um texugo prateado sobre campo partido de verde e marrom.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-serrett',
    name: "Casa Serrett",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/ad/Serrett_de_Colina_de_Prata.png",
    regionId: 'lannister',
    locationId: 'serrett',
    seat: "Colina Prateada",
    description: "Casa nobre das Terras Ocidentais, vassala da Casa Lannister de Rochedo Casterly, sediada em Colina Prateada (Colina de Prata). Seu brasão exibe um pavão em campo creme sob o lema \"Não Possuo Rivais\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-swyft',
    name: "Casa Swyft",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/c/c3/Swyft_de_Milharal.png",
    regionId: 'lannister',
    locationId: 'swyft',
    seat: "Campomilho",
    description: "Casa cavaleiresca das Terras Ocidentais juramentada a Rochedo Casterly, sediada em Campomilho (Campodemilho). Seu brasão ostenta um galo bantã azul em campo amarelo acompanhado do lema \"Acordado!\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-crakehall',
    name: "Casa Crakehall",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/f/f1/Crakehall_de_Pa%C3%A7o_de_Codorniz.png",
    regionId: 'lannister',
    locationId: 'crakehall',
    seat: "Crakehall",
    description: "Poderosa casa nobre das Terras Ocidentais, vassala da Casa Lannister, sediada em Crakehall (Paço de Codorniz). Conhecidos por sua aparência incomumente robusta, ostentam um javali negro e branco em campo marrom-borgonha sob o lema \"Nenhum Mais Selvagem\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-clegane',
    name: "Casa Clegane",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/7a/CClegane.png",
    regionId: 'lannister',
    locationId: 'clegane',
    seat: "Torre Clegane",
    description: "Casa cavaleiresca das Terras Ocidentais, vassala da Casa Lannister, com terras e fortaleza situadas a sudeste de Rochedo Casterly. Seu brasão ostenta três cães negros correndo em campo amarelo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-plumm',
    name: "Casa Plumm",
    motto: "Venha Experimentar-me",
    crestUrl: "https://wiki.geloefogo.com/images/thumb/b/b5/CPlumm.png/161px-CPlumm.png",
    regionId: 'lannister',
    locationId: 'plumm',
    seat: "Colina Dourada",
    description: "Antiga casa nobre das Terras Ocidentais, vassala da Casa Lannister de Rochedo Casterly. Seu brasão ostenta três círculos púrpura em campo amarelo sob o desafiador lema \"Venha Experimentar-me\".",
    sovereign: false,
    isDefault: true,
  },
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
  {
    id: 'default-velaryon',
    name: "Casa Velaryon",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/6/60/Velaryon_de_Derivamarca.gif",
    regionId: 'targaryen',
    locationId: 'velaryon',
    seat: "Derivamarca",
    description: "Antiga e orgulhosa casa nobre de sangue da Antiga Valíria, marcada por cabelos prateados e olhos violeta, governando Derivamarca, a maior ilha da Baía da Água Negra. Tradicionais senhores das marés, ostentam o cavalo-marinho prateado em campo verde-mar sob o lema \"Os Antigos, os Verdadeiros, os Valentes\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-celtigar',
    name: "Casa Celtigar",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/51/Celtigar_da_Ilha_da_Garra.gif",
    regionId: 'targaryen',
    locationId: 'celtigar',
    seat: "Ilha da Garra",
    description: "Antiga casa nobre de sangue valiriano juramentada a Pedra do Dragão, com sede na Ilha da Garra, na Baía dos Caranguejos. Históricos aliados da Coroa Targaryen desde a Guerra da Conquista, ostentam caranguejos vermelhos em campo branco.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-rosby',
    name: "Casa Rosby",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/79/Rosby.gif",
    regionId: 'targaryen',
    locationId: 'rosby',
    seat: "Rosby",
    description: "Casa nobre das Terras da Coroa que comanda o castelo e a vila de Rosby, situados ao norte de Porto Real em terras relevantes para o abastecimento da capital. Seu brasão consiste em três asnas vermelhas sobre campo de arminho.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-stokeworth',
    name: "Casa Stokeworth",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/e/eb/Stokeworth.gif",
    regionId: 'targaryen',
    locationId: 'stokeworth',
    seat: "Stokeworth",
    description: "Casa nobre das Terras da Coroa juramentada diretamente a Porto Real, sediada no Castelo de Stokeworth, ao norte da capital. Seu brasão retrata um cordeiro próximo a um cálice dourado em campo verde sob o lema \"Orgulhosos de Serem Fiéis\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-massey',
    name: "Casa Massey",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/7a/Massey.gif",
    regionId: 'targaryen',
    locationId: 'massey',
    seat: "Dançapedra",
    description: "Antiga casa nobre das Terras da Coroa sediada em Dançapedra (Bailepedra), na península do Gancho de Massey, à entrada sul da Baía da Água Negra. Seu brasão exibe uma espiral tripla em vermelho, verde e azul sobre campo branco.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-rykker',
    name: "Casa Rykker",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/d/d1/Rykker.gif",
    regionId: 'targaryen',
    locationId: 'rykker',
    seat: "Valdocaso",
    description: "Casa nobre das Terras da Coroa vinculada à região portuária de Valdocaso, às margens da Baía da Água Negra. Seu brasão exibe dois martelos de guerra cruzados sobre uma aspa branca.",
    sovereign: false,
    isDefault: true,
  },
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
  {
    id: 'default-oakheart',
    name: "Casa Oakheart",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/b/b7/Oakheart_de_Carvalho_Velho.png",
    regionId: 'tyrell',
    locationId: 'oakheart',
    seat: "Velho Carvalho",
    description: "Antiga e poderosa família da Campina, com sede em Velho Carvalho (Carvalho Velho), cuja ascendência remonta ao lendário Garth Mão Verde. Seu brasão ostenta três folhas de carvalho verdes em campo dourado sob o lema \"Nossas Raízes São Profundas\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-rowan',
    name: "Casa Rowan",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/c/c1/Rowan_de_Bosque_Dourado.png",
    regionId: 'tyrell',
    locationId: 'rowan',
    seat: "Bosque Dourado",
    description: "Tradicional casa nobre da Campina vassala da Casa Tyrell, sediada em Bosque Dourado (Bosquedouro), traçando sua linhagem até Garth Mão Verde por meio de sua filha Rowan Árvore-Dourada. Seu brasão exibe uma árvore dourada enraizada em campo prateado.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-crane',
    name: "Casa Crane",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/ab/Crane_do_Lago_Vermelho.png",
    regionId: 'tyrell',
    locationId: 'crane',
    seat: "Lago Vermelho",
    description: "Uma das principais casas nobres da Campina juramentadas à Casa Tyrell, sediada na fortaleza de Lago Vermelho. Seu brasão ostenta uma pala de garças douradas em campo azul-celeste.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-caswell',
    name: "Casa Caswell",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/3/37/Caswell_de_Ponteamarga.png",
    regionId: 'tyrell',
    locationId: 'caswell',
    seat: "Ponteamarga",
    description: "Casa nobre da Campina vassala da Casa Tyrell, sediada em Ponteamarga, ponto estratégico onde a Estrada da Rosa cruza o rio Vago. Detentores dos títulos de Senhores de Ponteamarga e Defensores dos Vaus, ostentam um centauro dourado em campo branco.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-fossoway',
    name: "Casa Fossoway",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/9/9e/Fossoway_do_Solar_de_Cidea.png",
    regionId: 'tyrell',
    locationId: 'fossoway',
    seat: "Salão de Cidra",
    description: "Tradicional casa nobre da Campina vassala da Casa Tyrell, sediada no Salão de Cidra (Solar de Sidra) e conhecida como os Fossoway da Maçã Vermelha, distinguindo-se do ramo cadete da Maçã Verde de Novo Barril. Seu brasão ostenta uma maçã vermelha em campo amarelo sob o lema \"O Gosto da Vitória\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-florent',
    name: "Casa Florent",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/6/6a/Florent_da_Fortaleza_das_%C3%81guas_Claras.png",
    regionId: 'tyrell',
    locationId: 'florent',
    seat: "Fortaleza de Águas Claras",
    description: "Orgulhosa casa nobre da Campina juramentada à Casa Tyrell e sediada na Fortaleza de Águas Claras, capaz de reunir milhares de espadas. Descendentes da antiga linhagem real Gardener — pela qual julgam ter maior direito sobre Jardim de Cima —, ostentam uma cabeça de raposa vermelha e dourada cercada de flores azuis.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-tarly',
    name: "Casa Tarly",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/5c/Tarly_de_Monte_Chifre.png",
    regionId: 'tyrell',
    locationId: 'tarly',
    seat: "Monte Chifre",
    description: "Antiga e honrada casa militar da Campina juramentada à Casa Tyrell, sediada na fortaleza de Monte Chifre, nos sopés das Montanhas Vermelhas de Dorne. Guardiões da espada de aço valiriano Veneno do Coração, ostentam um caçador armado em campo verde sob o lema \"Primeiros em Batalha\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-hightower',
    name: "Casa Hightower",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/6/66/Hightower_de_Torralta.png",
    regionId: 'tyrell',
    locationId: 'hightower',
    seat: "Vilavelha",
    description: "Uma das mais antigas, ricas e poderosas casas de Westeros, senhora da Torralta e de Vilavelha, lar da Cidadela e bastião histórico da Fé dos Sete. Guardiões da espada de aço valiriano Vigilância, ostentam uma torre branca escalonada coroada de fogo em campo cinza-fumaça sob o lema \"Nós Iluminamos o Caminho\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-redwyne',
    name: "Casa Redwyne",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/46/Redwyne_da_%C3%81rvore.png",
    regionId: 'tyrell',
    locationId: 'redwyne',
    seat: "A Árvore",
    description: "Poderosa casa nobre da Campina juramentada a Jardim de Cima, governando a ilha de A Árvore, ao sul de Vilavelha, famosa pelos melhores vinhos dos Sete Reinos. Comandantes da formidável Frota Redwyne, ostentam um cacho de uvas púrpura em campo azul sob o lema \"Maduros para a Vitória\".",
    sovereign: false,
    isDefault: true,
  },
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
  {
    id: 'default-tarth',
    name: "Casa Tarth",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/4b/Tarth_de_Solar_do_Entardecer.png",
    regionId: 'baratheon',
    locationId: 'tarth',
    seat: "Solar do Entardecer",
    description: "Uma das principais casas vassalas da Casa Baratheon, governando a bela ilha de Tarth e o Estreito de Tarth a partir de Solar do Entardecer, a nordeste da Baía dos Naufrágios. Seus senhores ostentam o título de Estrela da Tarde e o brasão quartelado de sóis amarelos em campo rosa e luas crescentes brancas em campo azul.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-connington',
    name: "Casa Connington",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/75/Connington_de_Poleiro_do_Grifo.png",
    regionId: 'baratheon',
    locationId: 'connington',
    seat: "Poleiro do Grifo",
    description: "Antiga casa das Terras da Tempestade juramentada a Ponta Tempestade, sediada na fortaleza de Poleiro do Grifo. Seu estandarte ostenta dois grifos combatentes espelhados sobre um campo partido em vermelho e prata.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-swann',
    name: "Casa Swann",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/57/Swann_de_Pedrelmo.png",
    regionId: 'baratheon',
    locationId: 'swann',
    seat: "Pedrelmo",
    description: "Poderosa casa nobre da Marca de Dorne, nas Terras da Tempestade, juramentada à Casa Baratheon e sediada na fortaleza de Pedrelmo. Seu brasão ostenta dois cisnes que se enfrentam em quadrantes de prata e negro.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-dondarrion',
    name: "Casa Dondarrion",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/c/c3/Dondarrion_de_Portonegro.png",
    regionId: 'baratheon',
    locationId: 'dondarrion',
    seat: "Portonegro",
    description: "Antiga casa das Marcas de Dorne juramentada a Ponta Tempestade, sediada em Portonegro, fortaleza próxima ao Caminho do Espinhaço que controla a passagem para Dorne. Seu brasão exibe um relâmpago roxo bifurcado em campo negro salpicado de estrelas de quatro pontas.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-caron',
    name: "Casa Caron",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/c/c0/Caron_de_Nocticantiga.png",
    regionId: 'baratheon',
    locationId: 'caron',
    seat: "Nocticanção",
    description: "Nobre casa das Marcas de Dorne, nas Terras da Tempestade, juramentada à Casa Baratheon e sediada em Nocticanção (Nocticantiga). Detentores do prestigiado título de Senhores da Marca, ostentam rouxinóis negros em campo dourado sob o lema \"Nenhuma Canção Tão Doce\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-selmy',
    name: "Casa Selmy",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/b/be/Selmy_de_Solar_de_Colheitas.png",
    regionId: 'baratheon',
    locationId: 'selmy',
    seat: "Solar da Colheita",
    description: "Tradicional casa nobre das Terras da Tempestade, vassala da Casa Baratheon, sediada em Solar da Colheita (Solar de Colheitas), nas Marcas. Seu brasão ostenta três espigas de trigo dourado em campo castanho.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-estermont',
    name: "Casa Estermont",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/2/24/Estermont_de_Pedraverde.png",
    regionId: 'baratheon',
    locationId: 'estermont',
    seat: "Pedraverde",
    description: "Casa nobre das Terras da Tempestade juramentada à Casa Baratheon, governando a ilha de Estermont a partir de Pedraverde, ao sul da Baía dos Naufrágios. Seu brasão exibe uma tartaruga marinha verde-escura sobre campo verde-claro.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-penrose',
    name: "Casa Penrose",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/56/Penrose_de_Pergaminhos.png",
    regionId: 'baratheon',
    locationId: 'penrose',
    seat: "Pergaminhos",
    description: "Tradicional casa nobre das Terras da Tempestade, vassala da Casa Baratheon, com sede na fortaleza de Pergaminhos. Seu brasão ostenta duas penas prateadas cruzadas em campo castanho, ligadas ao lema \"Estabelecemos Nossas Obras\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-yronwood',
    name: "Casa Yronwood",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/d/dc/Yronwood_de_Paloferro.png",
    regionId: 'martell',
    locationId: 'yronwood',
    seat: "Yronwood",
    description: "Antiga, orgulhosa e mais poderosa vassala da Casa Martell em Dorne, sediada em Yronwood (Paloferro), última fortaleza defensora do Caminho do Espinhaço. Antigos reis antes da chegada dos roinares, mantêm os títulos de O Sanguerreal e Guardião do Caminho de Pedra, sob o pórtico negro em campo cor-de-areia e o lema \"Nós Guardamos o Caminho\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-dayne',
    name: "Casa Dayne",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/1/13/Dayne_de_Tombastela.png",
    regionId: 'martell',
    locationId: 'dayne',
    seat: "Tombastela",
    description: "Antiga casa nobre dornesa juramentada à Casa Martell, sediada em Tombastela e acompanhada pelo ramo cadete de Alto Ermitério. Concedem ao cavaleiro mais digno o título de Espada da Manhã para empunhar Alvorada, forjada do núcleo de uma estrela caída, sob o brasão da espada e estrela cadente prateadas em campo lavanda.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-fowler',
    name: "Casa Fowler",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/f/fa/Fowler_de_Alcanceleste.png",
    regionId: 'martell',
    locationId: 'fowler',
    seat: "Tumbacéu",
    description: "Proeminente casa nobre dornesa aliada da Casa Martell desde a chegada de Nymeria, sediada em Tumbacéu (Alcanceleste). Detentores do título de Protetor do Passo do Príncipe e rivais históricos dos Yronwood, ostentam o falcão azul encapuzado em campo cinzento e o lema \"Deixe-me Pairar\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-blackmont',
    name: "Casa Blackmont",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/e/ea/Blackmont_de_Monpreto.png",
    regionId: 'martell',
    locationId: 'blackmont',
    seat: "Montenegro",
    description: "Uma das mais importantes casas nobres de Dorne, sediada em Montenegro (Monpreto), junto ao rio Torentine nas montanhas dornesas. Seu brasão ostenta um abutre negro segurando um bebê cor-de-rosa nas garras em campo amarelo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-uller',
    name: "Casa Uller",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/5/5c/Uller_de_Toca_do_Inferno.png",
    regionId: 'martell',
    locationId: 'uller',
    seat: "Toca do Inferno",
    description: "Uma das grandes casas nobres de Dorne, sediada na fortaleza desértica de Toca do Inferno, nomeada por visitantes indesejados ali queimados no passado. Famosos pelo temperamento imprevisível — segundo o ditado dornês, \"metade dos Uller são meio-loucos, e a outra metade é pior\" —, ostentam chamas vermelhas sobre campo amarelo.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-qorgyle',
    name: "Casa Qorgyle",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/a7/Qorgyle_de_Arenito.png",
    regionId: 'martell',
    locationId: 'qorgyle',
    seat: "Arenito",
    description: "Casa nobre dornesa juramentada a Lançassolar, sediada na fortaleza desértica de Arenito. Seu brasão exibe três escorpiões negros sobre campo vermelho.",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-jordayne',
    name: "Casa Jordayne",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/4/42/Jordayne_de_Tor.png",
    regionId: 'martell',
    locationId: 'jordayne',
    seat: "O Tor",
    description: "Casa nobre dornesa sediada em O Tor (Penha), localizada no litoral do Mar de Dorne. Seu brasão exibe uma pena dourada sobre campo axadrezado em tons de verde, associada ao lema \"Deixe Ser Escrito\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-allyrion',
    name: "Casa Allyrion",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/a/a6/Allyrion.png",
    regionId: 'martell',
    locationId: 'allyrion',
    seat: "Graçadivina",
    description: "Uma das principais casas nobres de Dorne, sediada em Graçadivina, estrategicamente posicionada no encontro dos rios Flagelo e Vaith. Seu brasão exibe uma mão dourada sobre campo dividido de negro e vermelho, ligada ao lema \"Nenhum Inimigo Pode Passar\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-toland',
    name: "Casa Toland",
    motto: "",
    crestUrl: "https://wiki.geloefogo.com/images/7/74/Toland_de_Montesp%C3%ADrito.png",
    regionId: 'martell',
    locationId: 'toland',
    seat: "Colina Fantasma",
    description: "Casa nobre dornesa juramentada a Lançassolar, sediada em Colina Fantasma (Monte Espírito), na costa leste de Dorne. Seu brasão ostenta um dragão verde mordendo a própria cauda em campo dourado, símbolo do tempo sem começo nem fim.",
    sovereign: false,
    isDefault: true,
  },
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
  {
    id: 'default-dragonstone',
    name: "Casa Targaryen de Pedra do Dragão",
    motto: "Fogo e Sangue",
    crestUrl: "https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png",
    regionId: 'targaryen',
    locationId: 'dragonstone',
    seat: "Pedra do Dragão",
    description: "Fortaleza ancestral da Casa Targaryen na ilha vulcânica da Baía da Água Negra, tradicionalmente governada pelo Príncipe de Pedra do Dragão, herdeiro aparente do Trono de Ferro. Erguida com arquitetura valiriana moldada a fogo de dragão, abriga o Monte Dragão, a Mesa Pintada e a guarnição leal à linhagem real sob o lema \"Fogo e Sangue\".",
    sovereign: false,
    isDefault: true,
  },
  {
    id: 'default-summerhall',
    name: "Casa Targaryen de Solarestival",
    motto: "Fogo e Sangue",
    crestUrl: "https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png",
    regionId: 'baratheon',
    locationId: 'summerhall',
    seat: "Solarestival",
    description: "Palácio real de veraneio da Casa Targaryen situado nas Marcas das Terras da Tempestade, erguido pelo Rei Daeron II próximo às fronteiras da Campina e de Dorne. Concedido a príncipes e membros da família real como domínio próprio, serve de residência principesca e centro de corte longe das intrigas de Porto Real sob o lema \"Fogo e Sangue\".",
    sovereign: false,
    isDefault: true,
  },
];

const EXTRA_DEFAULT_LOCATIONS = ['plumm', 'reyne', 'blackfyre', 'darklyn', 'peake', 'dragonstone', 'summerhall'];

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
  for (const item of list) {
    if (!item.description || !String(item.description).trim()) {
      const match = DEFAULT_RP_HOUSES.find(
        (d) => (item.locationId && d.locationId === item.locationId) || (!item.locationId && d.name === item.name),
      );
      if (match?.description) {
        item.description = match.description;
        changed = true;
      }
    }
  }
  if (changed) persistFallbackStore();
  return list;
}

function parseMaxSlots(rawMaxSlots, legacySlotsText = '', defaultMax = DEFAULT_HOUSE_MAX_SLOTS) {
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
  return defaultMax;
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

  const noLord = Boolean(body.noLord);
  const isRoyal = noLord ? false : Boolean(body.isRoyal);
  return {
    name,
    lord: noLord ? '' : lord.slice(0, 80),
    motto: motto.slice(0, 160),
    seat: seat.slice(0, 80),
    regionId,
    locationId: locationId.slice(0, 60),
    crestUrl,
    playable: Boolean(body.playable),
    sovereign: Boolean(body.sovereign),
    isRoyal,
    noLord,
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
  const hasExplicitMax = typeof doc.maxSlots === 'number' && Number.isFinite(doc.maxSlots) && doc.maxSlots >= 0;
  const maxSlots = hasExplicitMax ? doc.maxSlots : parseMaxSlots(undefined, doc.slots, DEFAULT_HOUSE_MAX_SLOTS);
  const noLord = Boolean(doc.noLord);
  const isRoyal = noLord ? false : Boolean(doc.isRoyal);
  const activeLordName = noLord
    ? ''
    : activeMembers.find((m) => Boolean(m?.isLord) && m.characterName)?.characterName || '';
  return {
    id: String(doc._id ?? doc.id),
    guildId: doc.guildId,
    name: doc.name,
    lord: noLord ? '' : doc.lord || activeLordName,
    motto: doc.motto || '',
    crestUrl: doc.crestUrl || '',
    regionId: doc.regionId,
    locationId: doc.locationId || '',
    seat: doc.seat || '',
    playable: Boolean(doc.playable),
    sovereign: doc.sovereign === undefined ? isLegacyDefaultSovereign(doc) : Boolean(doc.sovereign),
    isRoyal,
    noLord,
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
        isRoyal: Boolean(h.isRoyal),
        maxSlots: DEFAULT_HOUSE_MAX_SLOTS,
        slots: formatSlotsLabel(0, DEFAULT_HOUSE_MAX_SLOTS),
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

  const existingWithoutDescription = await RpHouse.findWithoutDescription(guildId);
  for (const doc of existingWithoutDescription) {
    const match = DEFAULT_RP_HOUSES.find(
      (d) => (doc.locationId && d.locationId === doc.locationId) || (!doc.locationId && d.name === doc.name),
    );
    if (match?.description) {
      await RpHouse.updateById(doc.id, guildId, { description: match.description });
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
          maxSlots: DEFAULT_HOUSE_MAX_SLOTS,
          slots: formatSlotsLabel(0, DEFAULT_HOUSE_MAX_SLOTS),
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
            maxSlots: DEFAULT_HOUSE_MAX_SLOTS,
            slots: formatSlotsLabel(0, DEFAULT_HOUSE_MAX_SLOTS),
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
  if (guildId) {
    await ensureSeeded(guildId);
    const docs = await RpHouse.listByGuild(guildId);
    if (docs.length === 0) return DEFAULT_RP_HOUSES.map(serializeDoc);
    return docs.map(serializeDoc);
  }
  let docs = await RpHouse.listByGuild(null);
  if (docs.length === 0) return DEFAULT_RP_HOUSES.map(serializeDoc);
  const unseededGuildIds = [...new Set(docs.map((d) => d.guildId).filter((g) => g && !seededGuilds.has(g)))];
  if (unseededGuildIds.length > 0) {
    for (const gId of unseededGuildIds) {
      await ensureSeeded(gId);
    }
    docs = await RpHouse.listByGuild(null);
  }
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

function getHouseSlotBreakdown(house, { excludeUserId = '' } = {}) {
  const maxSlots = Number(house?.maxSlots) || 0;
  const noLord = Boolean(house?.noLord);
  const active = Array.isArray(house?.activeMembers) ? house.activeMembers : [];
  const pending = Array.isArray(house?.pendingMembers) ? house.pendingMembers : [];
  const all = [...active, ...pending].filter(
    (m) => !excludeUserId || String(m?.userId) !== String(excludeUserId),
  );
  if (noLord) {
    const memberOccupied = all.length;
    const memberMax = maxSlots;
    const memberFull = maxSlots > 0 && memberOccupied >= memberMax;
    return {
      maxSlots,
      noLord: true,
      sovereignMax: 0,
      sovereignOccupied: 0,
      lordOccupied: false,
      memberMax,
      memberOccupied,
      memberFull,
      onlyLordSlotLeft: false,
    };
  }
  const lordOccupied = hasLordOccupied(house, { excludeUserId });
  const sovereignOccupied = lordOccupied ? 1 : 0;
  const memberOccupied = all.filter((m) => !m?.isLord).length;
  const memberMax = maxSlots > 0 ? Math.max(0, maxSlots - DEFAULT_HOUSE_SOVEREIGN_SLOTS) : 0;
  const memberFull = maxSlots > 0 && memberOccupied >= memberMax;
  const onlyLordSlotLeft = maxSlots > 0 && memberFull && !lordOccupied;
  return {
    maxSlots,
    noLord: false,
    sovereignMax: DEFAULT_HOUSE_SOVEREIGN_SLOTS,
    sovereignOccupied,
    lordOccupied,
    memberMax,
    memberOccupied,
    memberFull,
    onlyLordSlotLeft,
  };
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
      if (wantLord && serialized.noLord) {
        throw Object.assign(
          new Error(`A **${serialized.name}** está configurada como **Sem Lorde** e não possui vaga de Lorde/Lady Soberano(a).`),
          { status: 400 },
        );
      }
      if (wantLord && hasLordOccupied(serialized, { excludeUserId: userId })) {
        throw Object.assign(new Error('A vaga de **Lorde Soberano** desta casa já está ocupada.'), { status: 409 });
      }
      const prevActive = serialized.activeMembers.find((m) => m.userId === userId);
      const nextActive = serialized.activeMembers.map((m) =>
        m.userId === userId ? { ...m, isLord: wantLord } : m,
      );
      const nextPending = serialized.pendingMembers.map((m) =>
        m.userId === userId ? { ...m, isLord: wantLord } : m,
      );
      let nextLord = list[idx].lord || '';
      if (prevActive) {
        if (wantLord && prevActive.characterName) {
          nextLord = prevActive.characterName;
        } else if (!wantLord && prevActive.characterName && nextLord === prevActive.characterName) {
          nextLord = '';
        }
      }
      list[idx] = { ...list[idx], lord: nextLord, activeMembers: nextActive, pendingMembers: nextPending };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    const doc = await RpHouse.findById(houseId, guildId);
    if (!doc) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    const serialized = serializeDoc(doc);
    if (wantLord && serialized.noLord) {
      throw Object.assign(
        new Error(`A **${serialized.name}** está configurada como **Sem Lorde** e não possui vaga de Lorde/Lady Soberano(a).`),
        { status: 400 },
      );
    }
    if (wantLord && hasLordOccupied(serialized, { excludeUserId: userId })) {
      throw Object.assign(new Error('A vaga de **Lorde Soberano** desta casa já está ocupada.'), { status: 409 });
    }
    const prevActive = (doc.activeMembers || []).find((m) => m.userId === userId);
    const nextActive = (doc.activeMembers || []).map((m) =>
      m.userId === userId ? { ...m, isLord: wantLord } : m,
    );
    const nextPending = (doc.pendingMembers || []).map((m) =>
      m.userId === userId ? { ...m, isLord: wantLord } : m,
    );
    const patch = {
      activeMembers: nextActive,
      pendingMembers: nextPending,
    };
    if (prevActive) {
      if (wantLord && prevActive.characterName) {
        patch.lord = prevActive.characterName;
      } else if (!wantLord && prevActive.characterName && doc.lord === prevActive.characterName) {
        patch.lord = '';
      }
    }
    const updated = await RpHouse.updateById(houseId, guildId, patch);
    return serializeDoc(updated);
  });
}

async function updateHouseMemberName({ guildId, houseId, userId, characterName = '' }) {
  const cleanName = String(characterName || '').trim().slice(0, 80);
  return withKeyLock(`house:${guildId}:${houseId}`, async () => {
    if (!isDatabaseReady()) {
      const list = getMemoryGuildList(guildId);
      const idx = list.findIndex((h) => String(h.id) === String(houseId));
      if (idx === -1) return null;
      const house = list[idx];
      const serialized = serializeDoc(house);
      const activeMember = serialized.activeMembers.find((m) => m.userId === userId);
      const nextActive = serialized.activeMembers.map((m) =>
        m.userId === userId ? { ...m, characterName: cleanName } : m,
      );
      const nextPending = serialized.pendingMembers.map((m) =>
        m.userId === userId ? { ...m, characterName: cleanName } : m,
      );
      const nextLord =
        activeMember?.isLord && (cleanName || house.lord === activeMember.characterName)
          ? cleanName
          : house.lord || '';
      list[idx] = { ...house, lord: nextLord, activeMembers: nextActive, pendingMembers: nextPending };
      persistFallbackStore();
      return serializeDoc(list[idx]);
    }

    const doc = await RpHouse.findById(houseId, guildId);
    if (!doc) return null;
    const activeMember = (doc.activeMembers || []).find((m) => m.userId === userId);
    const nextActive = (doc.activeMembers || []).map((m) =>
      m.userId === userId ? { ...m, characterName: cleanName } : m,
    );
    const nextPending = (doc.pendingMembers || []).map((m) =>
      m.userId === userId ? { ...m, characterName: cleanName } : m,
    );
    const patch = {
      activeMembers: nextActive,
      pendingMembers: nextPending,
    };
    if (activeMember?.isLord && (cleanName || doc.lord === activeMember.characterName)) {
      patch.lord = cleanName;
    }
    const updated = await RpHouse.updateById(houseId, guildId, patch);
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
      const resolvedIsLord = serialized.noLord
        ? false
        : typeof isLord === 'boolean'
          ? isLord
          : Boolean(prevEntry?.isLord);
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
      const nextLord = resolvedIsLord && characterName ? String(characterName).trim().slice(0, 80) : house.lord || '';
      list[idx] = {
        ...house,
        lord: nextLord,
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
    const resolvedIsLord = doc.noLord
      ? false
      : typeof isLord === 'boolean'
        ? isLord
        : Boolean(prevEntry?.isLord);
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
    const patch = {
      pendingMembers: nextPending,
      activeMembers: nextActive,
      occupiedCount,
      maxSlots: effectiveMax,
      slots: formatSlotsLabel(occupiedCount, effectiveMax, doc.slots),
    };
    if (resolvedIsLord && characterName) {
      patch.lord = String(characterName).trim().slice(0, 80);
    }
    const updated = await RpHouse.updateById(houseId, guildId, patch);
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
      const shouldClearLord = Boolean(existing?.isLord && existing.characterName && house.lord === existing.characterName);
      list[idx] = {
        ...house,
        lord: shouldClearLord ? '' : house.lord || '',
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
    const patch = {
      pendingMembers: nextPending,
      activeMembers: nextActive,
      pastReservations: nextPast,
      occupiedCount,
      maxSlots: effectiveMax,
      slots: formatSlotsLabel(occupiedCount, effectiveMax, doc.slots),
    };
    if (existing?.isLord && existing.characterName && doc.lord === existing.characterName) {
      patch.lord = '';
    }
    const updated = await RpHouse.updateById(houseId, guildId, patch);
    return serializeDoc(updated);
  });
}

async function reconcileHouseCounters(guildId, sheets = []) {
  return withKeyLock(`reconcile:${guildId}`, async () => {
    const houses = await listRpHouses(guildId);
    const houseById = new Map(houses.map((h) => [h.id, h]));
    const byHouse = new Map(houses.map((h) => [h.id, { active: [], pending: [] }]));

    for (const sheet of sheets) {
      const bucket = byHouse.get(String(sheet.houseId));
      const houseObj = houseById.get(String(sheet.houseId));
      if (!bucket) continue;
      const isLord = houseObj?.noLord ? false : Boolean(sheet.wantsSovereign);
      if (sheet.status === 'ATIVA' || sheet.status === 'EM_REVISAO') {
        bucket.active.push({
          userId: sheet.userId,
          sheetId: String(sheet._id ?? sheet.id),
          characterName: sheet.identity?.name || '',
          title: sheet.classification?.title || '',
          isLord,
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
          isLord,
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
  DEFAULT_HOUSE_MEMBER_SLOTS,
  DEFAULT_HOUSE_SOVEREIGN_SLOTS,
  DEFAULT_HOUSE_MAX_SLOTS,
  isDatabaseReady,
  listRpHouses,
  listPublicRpHouses,
  listPlayableHouses,
  getRpHouseById,
  hasAvailableSlot,
  hasLordOccupied,
  getHouseSlotBreakdown,
  getHouseLordMember,
  setHouseMemberLordFlag,
  updateHouseMemberName,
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
