(function () {
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
  }

  function normalizeText(value) {
    return String(value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  const MODULES = {
    xp: {
      name: 'XP e evolução',
      shortLabel: 'XP e Evolução',
      category: 'Personagem',
      summary: 'Conquiste experiência com cenas e evolua as habilidades da sua ficha.',
      relationsLabel: 'Habilidades · Tempo',
      accent: '#d4b44a',
      related: ['habilidades', 'tempo', 'casas'],
      journey: 'semana',
      html: [
        '<h3>O que entra na ficha</h3>',
        '<p>Escolha cinco habilidades e uma bênção gratuita na criação. As cinco habilidades começam no nível 0 e permanecem as mesmas durante a progressão. O personagem pode comprar mais duas bênçãos, até o máximo de três.</p>',
        '<h3>Recebimento semanal</h3>',
        '<p>Apresente a comprovação das cenas à moderação no fim da semana OFF. Use a faixa correspondente ao total de cenas.</p>',
        '<table><thead><tr><th>Cenas comprovadas na semana</th><th>XP recebido</th></tr></thead><tbody>',
        '<tr><td>1 a 5</td><td>10 XP</td></tr>',
        '<tr><td>6 a 10</td><td>15 XP</td></tr>',
        '<tr><td>11 ou mais</td><td>30 XP</td></tr>',
        '</tbody></table>',
        '<p>O Lorde que publicar o resumo mensal de sua região ao fim da semana OFF recebe mais 10 XP. A semana cobre um mês de acontecimentos ON.</p>',
        '<h3>Gastar XP</h3>',
        '<table><thead><tr><th>Compra</th><th>Custo da etapa</th><th>Total na habilidade</th></tr></thead><tbody>',
        '<tr><td>Nível 0 para 1</td><td>100 XP</td><td>100 XP</td></tr>',
        '<tr><td>Nível 1 para 2</td><td>150 XP</td><td>250 XP</td></tr>',
        '<tr><td>Nível 2 para 3</td><td>200 XP</td><td>450 XP</td></tr>',
        '<tr><td>Bênção adicional</td><td>300 XP cada</td><td>—</td></tr>',
        '</tbody></table>',
        '<p>Compre os níveis em sequência e desconte apenas o custo da etapa. Com 180 XP e uma habilidade no nível 1, você pode pagar 150 XP pelo nível 2 e guardar os 30 XP restantes.</p>',
        '<p>Levar cinco habilidades ao nível 3 custa 2.250 XP. Somadas as duas bênçãos adicionais, o investimento total é de 2.850 XP.</p>',
      ].join(''),
    },

    habilidades: {
      name: 'Habilidades',
      shortLabel: 'Habilidades',
      category: 'Personagem',
      summary: 'Consulte atributos, especialidades e bônus antes de rolar o dado.',
      relationsLabel: 'XP e evolução · Dragões',
      accent: '#a992d6',
      related: ['xp', 'dragoes', 'guerras'],
      journey: 'semana',
      html: [
        '<h3>Da ficha para a cena</h3>',
        '<p>Escolha cinco habilidades na criação do personagem. Todas começam no nível 0. A habilidade indica o que ele sabe fazer, e o atributo determina até onde sua especialização pode chegar. Quando houver um teste individual, role <strong>1d100 e some o bônus aplicável</strong>. Compare o total à dificuldade indicada pela narração ou à rolagem do oponente.</p>',
        '<p>Um negociador pode usar sua habilidade ao propor um preço. A outra Casa continua decidindo se aceita o acordo. Um comandante pode planejar a marcha de suas tropas, e a administração aplica os bônus de guerra pertinentes à situação e à ficha.</p>',
        '<h3>Os cinco atributos</h3>',
        '<table><thead><tr><th>Atributo</th><th>O que entra no teste</th></tr></thead><tbody>',
        '<tr><th>Social</th><td>Persuasão, etiqueta, reputação, negociação e liderança.</td></tr>',
        '<tr><th>Físico</th><td>Força, vigor, resistência, tolerância à dor e recuperação.</td></tr>',
        '<tr><th>Destreza</th><td>Agilidade, precisão, reflexos, coordenação e furtividade.</td></tr>',
        '<tr><th>Intelecto</th><td>Conhecimento, investigação, lógica, estratégia e técnica.</td></tr>',
        '<tr><th>Sabedoria</th><td>Percepção, intuição, vontade, orientação e leitura do ambiente.</td></tr>',
        '</tbody></table>',
        '<h3>Graduação e potencial</h3>',
        '<p>A graduação atual do atributo permite alcançar determinada especialidade. A graduação inicial também define o potencial final do atributo. Escolha um atributo Péssimo como debilidade. Ele recebe <strong>−20</strong> nos testes e suas habilidades ficam fora da seleção inicial.</p>',
        '<table><thead><tr><th>Graduação inicial</th><th>Especialidade permitida</th><th>Potencial final</th></tr></thead><tbody>',
        '<tr><th>Excelente</th><td>Até nível 3</td><td>Ápice</td></tr>',
        '<tr><th>Ótimo</th><td>Até nível 2</td><td>Excelente</td></tr>',
        '<tr><th>Bom</th><td>Até nível 1</td><td>Ótimo</td></tr>',
        '<tr><th>Mediano</th><td>Sem especialidade nesta graduação</td><td>Bom</td></tr>',
        '<tr><th>Péssimo</th><td>Debilidade</td><td>Ruim, com retirada da penalidade</td></tr>',
        '</tbody></table>',
        '<h3>Como evoluir</h3>',
        '<p>Invista XP nas cinco habilidades da ficha. Os níveis são comprados em sequência por 100, 150 e 200 XP adicionais. Uma habilidade passa do nível 0 ao 3 por 450 XP. O saldo excedente permanece com o personagem. As cenas comprovadas e o fechamento semanal determinam quanto XP ele recebe.</p>',
        '<h3>Caçador de Dragões</h3>',
        '<p>O bônus acompanha o <strong>personagem que opera a artilharia</strong>. Ele se aplica ao disparo de balista ou escorpião contra um dragão. No nível 3, o bônus total do operador chega a <strong>+50</strong>. Aplique-o uma vez à rolagem do disparo. Em um duelo entre dragões, consulte os modificadores naturais e as bênçãos dos envolvidos.</p>',
        '<h3>Catálogo de consulta por atributo</h3>',
        '<p>O documento de referência da versão 2.0 reúne as 60 habilidades abaixo. Cada entrada indica o teste, o bônus-base e as três especialidades na ordem de evolução. Para uma ficha de Dragon’s Legacy, consulte a redação homologada pela moderação quando houver divergência com esse catálogo de referência.</p>',
        '<details><summary>Social · 12 habilidades</summary><dl>',
        '<dt><strong>Presença Imponente</strong></dt><dd><strong>+25</strong> em Presença / Intimidação. Autoridade natural, postura dominante e capacidade de impor respeito.<br><small>N1 Sangue Antigo (<strong>+5</strong>) · N2 Autoridade Inata (<strong>+8</strong>) · N3 Soberania Absoluta (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Cortesia Impecável</strong></dt><dd><strong>+15</strong> em Dissimulação Social. Controle de expressão, etiqueta e capacidade de ocultar intenções sob polidez.<br><small>N1 Rosto de Pedra (<strong>+8</strong>) · N2 Véu de Etiqueta (<strong>+12</strong>) · N3 Muralha de Polidez (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Oratória Cativante</strong></dt><dd><strong>+25</strong> em Persuasão. Capacidade de organizar argumentos e prender a atenção de um público ou interlocutor.<br><small>N1 Cadência Melódica (<strong>+5</strong>) · N2 Verbo Cativante (<strong>+8</strong>) · N3 Voz Irresistível (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Beleza Magnética</strong></dt><dd><strong>+25</strong> em Sedução. Uso consciente da aparência, postura e contato pessoal em interações de atração.<br><small>N1 Olhar de Lenda (<strong>+5</strong>) · N2 Presença Inebriante (<strong>+8</strong>) · N3 Fascínio de Corte (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Língua de Prata</strong></dt><dd><strong>+25</strong> em Engodo. Mentiras, meias-verdades, blefes e manipulação verbal.<br><small>N1 Sussurro de Dúvida (<strong>+5</strong>) · N2 Trama Invisível (<strong>+8</strong>) · N3 Mestre do Engodo (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Negociador</strong></dt><dd><strong>+25</strong> em Negociação. Barganha, concessões, preços, acordos e trocas de interesse.<br><small>N1 Acordo Salva-Face (<strong>+5</strong>) · N2 Conciliador (<strong>+8</strong>) · N3 Diplomacia do Ouro (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Homem de Palavra</strong></dt><dd><strong>+25</strong> em Confiança. Reputação pessoal de honra e credibilidade ao assumir compromissos.<br><small>N1 Juramento Firme (<strong>+5</strong>) · N2 Reputação de Ferro (<strong>+8</strong>) · N3 Símbolo de Verdade (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Diplomata de Corte</strong></dt><dd><strong>+15</strong> em Dissimulação / Etiqueta. Leitura das convenções nobres, ameaças veladas e comunicação indireta em ambientes formais.<br><small>N1 Fala Dupla (<strong>+8</strong>) · N2 Sagacidade Velada (<strong>+12</strong>) · N3 Mestre de Corte (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Favor Popular</strong></dt><dd><strong>+15</strong> em Reputação. Prestígio entre povo, soldados, cortesãos ou plateias, quando essa fama for relevante.<br><small>N1 Canções de Glória (<strong>+8</strong>) · N2 Brilho Público (<strong>+12</strong>) · N3 Lenda Viva (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Voz de Comando</strong></dt><dd><strong>+25</strong> em Liderança. Dar ordens claras e manter atenção em situações de tensão ou urgência.<br><small>N1 Tom de Ferro (<strong>+5</strong>) · N2 Ordem Inquestionável (<strong>+8</strong>) · N3 Comando Absoluto (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Conselheiro</strong></dt><dd><strong>+25</strong> em Persuasão. Convencer por prudência, aconselhamento e apresentação calma de riscos e alternativas.<br><small>N1 Calma Contagiante (<strong>+5</strong>) · N2 Conselho Sábio (<strong>+8</strong>) · N3 Visão de Estado (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Autoridade Moral</strong></dt><dd><strong>+25</strong> em Persuasão Moral. Influência baseada em reputação ética, religiosa ou exemplar quando pertinente à cena.<br><small>N1 Exemplo Público (<strong>+5</strong>) · N2 Peso Moral (<strong>+8</strong>) · N3 Voz da Doutrina (<strong>+12</strong>)</small></dd>',
        '</dl></details>',
        '<details><summary>Físico · 12 habilidades</summary><dl>',
        '<dt><strong>Constituição Robusta</strong></dt><dd><strong>+25</strong> em Vigor. Resistência geral a fadiga, privação e desgaste físico.<br><small>N1 Corpo Calejado (<strong>+5</strong>) · N2 Ritmo Inquebrável (<strong>+8</strong>) · N3 Vitalidade Ancestral (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Armadura Familiar</strong></dt><dd><strong>+15</strong> em Vigor em Armadura. Reduz o impacto do peso e do esforço prolongado ao lutar ou marchar com armadura pesada.<br><small>N1 Ajuste de Escudeiro (<strong>+8</strong>) · N2 Segunda Pele (<strong>+12</strong>) · N3 Casca de Aço (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Atleta</strong></dt><dd><strong>+25</strong> em Estamina / Atletismo. Esforços contínuos, corrida, escalada, natação e resistência esportiva.<br><small>N1 Pulmões de Ferro (<strong>+5</strong>) · N2 Ritmo de Guerra (<strong>+8</strong>) · N3 Fôlego Lendário (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Tolerância a Toxinas</strong></dt><dd><strong>+25</strong> em Resistência. Resistência a venenos, álcool e outras substâncias tóxicas.<br><small>N1 Estômago Forte (<strong>+5</strong>) · N2 Sangue Resistente (<strong>+8</strong>) · N3 Antídoto Vivo (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Recuperação Veloz</strong></dt><dd><strong>+15</strong> em Cura / Recuperação. Favorece recuperação física e testes ligados à cicatrização natural.<br><small>N1 Fôlego Renovado (<strong>+8</strong>) · N2 Cicatriz Rápida (<strong>+12</strong>) · N3 Vitalidade de Guerra (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Força Bruta</strong></dt><dd><strong>+25</strong> em Força. Empurrar, erguer, quebrar, segurar ou vencer oposição puramente muscular.<br><small>N1 Pegada de Urso (<strong>+5</strong>) · N2 Poder do Martelo (<strong>+8</strong>) · N3 Força de Gigante (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Primeiros Socorros</strong></dt><dd><strong>+25</strong> em Medicina de Campo. Estancar sangramento, estabilizar feridos e realizar atendimento imediato.<br><small>N1 Estancamento Ágil (<strong>+5</strong>) · N2 Sutura de Guerra (<strong>+8</strong>) · N3 Cirurgião de Batalha (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Tolerância à Dor</strong></dt><dd><strong>+25</strong> em Dor / Choque. Manter ação e concentração sob dor física, ferimentos e impacto.<br><small>N1 Calma no Caos (<strong>+5</strong>) · N2 Desprezo à Dor (<strong>+8</strong>) · N3 Determinação de Ferro (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Equilíbrio Marcial</strong></dt><dd><strong>+15</strong> em Acrobacia Física. Quedas, impactos, empurrões e recuperação de postura em combate.<br><small>N1 Queda Suave (<strong>+8</strong>) · N2 Base Marcial (<strong>+12</strong>) · N3 Reflexo Acrobático (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Punhos Pesados</strong></dt><dd><strong>+15</strong> em Dano Desarmado. Aumenta a eficácia de golpes desarmados e impactos corporais.<br><small>N1 Junta Pesada (<strong>+8</strong>) · N2 Golpe de Marreta (<strong>+12</strong>) · N3 Impacto Brutal (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Pegada de Ferro</strong></dt><dd><strong>+25</strong> em Resistência a Desarme. Manter arma, escudo ou objeto sob tentativa direta de desarme.<br><small>N1 Aperto Firme (<strong>+5</strong>) · N2 Punho de Tenaz (<strong>+8</strong>) · N3 Garra de Dragão (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Veterano de Batalha</strong></dt><dd><strong>+25</strong> em Choque Físico. Resistir ao impacto psicológico e corporal imediato de golpes, sangue e caos de combate.<br><small>N1 Pele Calejada (<strong>+5</strong>) · N2 Memória do Aço (<strong>+8</strong>) · N3 Indiferença ao Golpe (<strong>+12</strong>)</small></dd>',
        '</dl></details>',
        '<details><summary>Destreza · 12 habilidades</summary><dl>',
        '<dt><strong>Reflexos de Duelista</strong></dt><dd><strong>+25</strong> em Iniciativa. Reagir rapidamente ao início de confrontos e mudanças súbitas em combate.<br><small>N1 Saque Ágil (<strong>+5</strong>) · N2 Instinto de Lâmina (<strong>+8</strong>) · N3 Dança da Morte (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Mãos Firmes</strong></dt><dd><strong>+25</strong> em Precisão. Controle fino das mãos sob pressão, inclusive ataques direcionados e tarefas delicadas.<br><small>N1 Nervos Calmos (<strong>+5</strong>) · N2 Toque de Precisão (<strong>+8</strong>) · N3 Rigor de Mestre (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Passos Silenciosos</strong></dt><dd><strong>+25</strong> em Furtividade. Mover-se sem produzir ruído e aproximar-se sem ser percebido.<br><small>N1 Sombra Silenciosa (<strong>+5</strong>) · N2 Pegada Fantasma (<strong>+8</strong>) · N3 Presença Inaudível (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Cavaleiro</strong></dt><dd><strong>+25</strong> em Cavalgar. Controle de montaria em deslocamento, combate, fuga e terreno difícil.<br><small>N1 Trote Nobre (<strong>+5</strong>) · N2 Galope de Guerra (<strong>+8</strong>) · N3 Cavaleiro Lendário (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Equilíbrio Natural</strong></dt><dd><strong>+15</strong> em Acrobacia. Manter equilíbrio em superfícies instáveis, estreitas ou durante movimentos bruscos.<br><small>N1 Centro Estável (<strong>+8</strong>) · N2 Postura de Gato (<strong>+12</strong>) · N3 Acrobatismo Superior (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Golpe de Precisão</strong></dt><dd><strong>+25</strong> em Ataque. Explorar brechas, juntas e pontos vulneráveis na defesa do oponente.<br><small>N1 Furo de Malha (<strong>+5</strong>) · N2 Olho na Brecha (<strong>+8</strong>) · N3 Lâmina Cirúrgica (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Mãos Livres na Sela</strong></dt><dd><strong>+25</strong> em Cavalgar. Controlar a montaria com pernas e peso corporal enquanto usa arma, arco ou escudo.<br><small>N1 Controle de Joelho (<strong>+5</strong>) · N2 Guia de Batalha (<strong>+8</strong>) · N3 Unidade com a Montaria (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Prestidigitação</strong></dt><dd><strong>+25</strong> em Prestidigitação. Furtos discretos, truques manuais, manipulação de pequenos objetos e ações rápidas.<br><small>N1 Furto Sutil (<strong>+5</strong>) · N2 Mão Invisível (<strong>+8</strong>) · N3 Mestre das Mãos (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Arqueiro</strong></dt><dd><strong>+25</strong> em Pontaria. Disparos com arco ou besta, inclusive alvos móveis e distâncias difíceis.<br><small>N1 Tiro Longo (<strong>+5</strong>) · N2 Flecha de Falcão (<strong>+8</strong>) · N3 Olho de Corvo (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Escalador</strong></dt><dd><strong>+25</strong> em Acrobacia / Escalada. Telhados, muralhas, árvores, penhascos e deslocamento vertical perigoso.<br><small>N1 Salto Vertical (<strong>+5</strong>) · N2 Andarilho de Telhados (<strong>+8</strong>) · N3 Senhor das Alturas (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Arremesso Certeiro</strong></dt><dd><strong>+25</strong> em Pontaria de Arremesso. Facas, machados, lanças leves e outros projéteis lançados à mão.<br><small>N1 Giro Estável (<strong>+5</strong>) · N2 Lâmina Voadora (<strong>+8</strong>) · N3 Letalidade de Longo Alcance (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Evasão</strong></dt><dd><strong>+25</strong> em Evasão. Escapar de agarrões, restrições corporais e ataques que dependam de mobilidade.<br><small>N1 Desatar Nós (<strong>+5</strong>) · N2 Corpo de Enguia (<strong>+8</strong>) · N3 Mestre da Evasão (<strong>+12</strong>)</small></dd>',
        '</dl></details>',
        '<details><summary>Intelecto · 12 habilidades</summary><dl>',
        '<dt><strong>Investigador</strong></dt><dd><strong>+25</strong> em Investigação. Encontrar inconsistências, pistas documentais, detalhes suspeitos e relações entre evidências.<br><small>N1 Olho Clínico (<strong>+5</strong>) · N2 Detetive de Pergaminhos (<strong>+8</strong>) · N3 Erudição Investigativa (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Toxicologista</strong></dt><dd><strong>+25</strong> em Alquimia de Venenos. Identificar, preparar e compreender venenos, peçonhas e antídotos, conforme regras próprias de produção.<br><small>N1 Alquimia de Sombras (<strong>+5</strong>) · N2 Mestre Toxicologista (<strong>+8</strong>) · N3 Beijo da Viúva (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Fisionomista</strong></dt><dd><strong>+15</strong> em Reconhecimento. Reconhecer rostos, traços, disfarces simples e identidades já conhecidas.<br><small>N1 Reconhecimento Ágil (<strong>+8</strong>) · N2 Fisionomista de Corte (<strong>+12</strong>) · N3 Sentinela de Identidades (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Mente Analítica</strong></dt><dd><strong>+25</strong> em Lógica. Conectar fatos, testar coerência e desmontar contradições.<br><small>N1 Percepção de Fatos (<strong>+5</strong>) · N2 Raciocínio Frio (<strong>+8</strong>) · N3 Oráculo da Razão (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Erudição</strong></dt><dd><strong>+15</strong> em Conhecimento. Formação acadêmica geral: história, leis, ciência, textos e cultura erudita.<br><small>N1 Estudioso (<strong>+8</strong>) · N2 Conhecimento de Cidadela (<strong>+12</strong>) · N3 Sábio do Reino (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Estrategista</strong></dt><dd><strong>+25</strong> em Estratégia. Planejamento de operações, posicionamento, recursos e antecipação de respostas adversárias.<br><small>N1 Previsão de Falhas (<strong>+5</strong>) · N2 Mestre de Logística (<strong>+8</strong>) · N3 Grande Estrategista (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Heráldica e Genealogia</strong></dt><dd><strong>+25</strong> em Conhecimento Nobiliárquico. Casas, brasões, linhagens, alianças, precedentes familiares e legitimidade.<br><small>N1 Identificador de Selos (<strong>+5</strong>) · N2 Genealogista Real (<strong>+8</strong>) · N3 Mestre das Linhagens (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Cartografia e Rotas</strong></dt><dd><strong>+25</strong> em Navegação / Logística. Mapas, estradas, rotas de marcha, distâncias e planejamento de deslocamento.<br><small>N1 Guia de Estradas (<strong>+5</strong>) · N2 Cartógrafo de Guerra (<strong>+8</strong>) · N3 Olho de Mapa (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Alquimista</strong></dt><dd><strong>+25</strong> em Alquimia. Compostos, reagentes, óleos, fumaças, ácidos e processos químicos não venenosos.<br><small>N1 Mistura Volátil (<strong>+5</strong>) · N2 Manipulador de Reações (<strong>+8</strong>) · N3 Mestre Alquímico (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Arquitetura e Estruturas</strong></dt><dd><strong>+25</strong> em Engenharia. Construção, estabilidade, passagens, pontos frágeis e análise técnica de edificações.<br><small>N1 Olhar de Pedreiro (<strong>+5</strong>) · N2 Arquiteto de Brechas (<strong>+8</strong>) · N3 Mestre Construtor (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Idiomas</strong></dt><dd><strong>+15</strong> em Linguagem. Aprendizado e uso de línguas estrangeiras e dialetos relevantes.<br><small>N1 Dialeto Estrangeiro (<strong>+8</strong>) · N2 Mestre de Idiomas (<strong>+12</strong>) · N3 Voz do Mundo (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Contabilidade</strong></dt><dd><strong>+25</strong> em Gestão. Livros-caixa, custos, desvios, contratos financeiros e administração de recursos.<br><small>N1 Tesoureiro de Casa (<strong>+5</strong>) · N2 Auditor de Ouro (<strong>+8</strong>) · N3 Mestre da Moeda (<strong>+12</strong>)</small></dd>',
        '</dl></details>',
        '<details><summary>Sabedoria · 12 habilidades</summary><dl>',
        '<dt><strong>Mente Inabalável</strong></dt><dd><strong>+25</strong> em Resistência Mental. Resistir a pressão psicológica, medo, provocação e tentativas de quebrar a concentração.<br><small>N1 Mente Firme (<strong>+5</strong>) · N2 Fortaleza de Espírito (<strong>+8</strong>) · N3 Insubjugável (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Atenção ao Ambiente</strong></dt><dd><strong>+25</strong> em Percepção. Ruídos, movimentos, alterações no cenário e sinais imediatos de perigo.<br><small>N1 Percepção Acústica (<strong>+5</strong>) · N2 Sentinela de Sombras (<strong>+8</strong>) · N3 Vigilância Total (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Leitura de Autoridade</strong></dt><dd><strong>+25</strong> em Intuição. Perceber hierarquias informais, liderança real e relações de poder.<br><small>N1 Olhar de Julgador (<strong>+5</strong>) · N2 Intuição de Poder (<strong>+8</strong>) · N3 Mestre das Hierarquias (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Olhar de Caçador</strong></dt><dd><strong>+25</strong> em Percepção Visual. Rastrear visualmente alvos, movimentos e detalhes em ambientes movimentados.<br><small>N1 Rastreador de Olhar (<strong>+5</strong>) · N2 Visão de Águia (<strong>+8</strong>) · N3 Predador do Horizonte (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Calma Treinada</strong></dt><dd><strong>+25</strong> em Resistência Mental. Manter controle sob caos, urgência, pânico e pressão intensa.<br><small>N1 Calma Sob Fogo (<strong>+5</strong>) · N2 Serenidade Marcial (<strong>+8</strong>) · N3 Frieza de General (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Vontade Própria</strong></dt><dd><strong>+25</strong> em Vontade. Resistir a coerção social, ordens abusivas, chantagem emocional e tentações contrárias aos próprios objetivos.<br><small>N1 Convicção Própria (<strong>+5</strong>) · N2 Espírito Independente (<strong>+8</strong>) · N3 Voz da Consciência (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Visão na Penumbra</strong></dt><dd><strong>+15</strong> em Percepção em Baixa Luz. Adaptação visual em ambientes escuros sem conceder visão sobrenatural.<br><small>N1 Visão de Crepúsculo (<strong>+8</strong>) · N2 Olho da Noite (<strong>+12</strong>) · N3 Senhor das Sombras (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Sentido de Trilha</strong></dt><dd><strong>+15</strong> em Percepção de Viagem. Identificar sinais de passagem, emboscada, alterações em estradas e terreno.<br><small>N1 Sentido de Trilhas (<strong>+8</strong>) · N2 Mateiro de Fronteira (<strong>+12</strong>) · N3 Instinto Selvagem (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Orientação</strong></dt><dd><strong>+15</strong> em Navegação Intuitiva. Manter direção por terreno, vento, estrelas e referências naturais.<br><small>N1 Bússola Humana (<strong>+8</strong>) · N2 Navegador de Estrelas (<strong>+12</strong>) · N3 Guia do Reino (<strong>+15</strong>)</small></dd>',
        '<dt><strong>Boticário</strong></dt><dd><strong>+25</strong> em Cura / Ervas. Preparar unguentos, infusões e cuidados medicinais simples, conforme regras de medicina e produção.<br><small>N1 Mistura de Ervas (<strong>+5</strong>) · N2 Curandeiro de Campo (<strong>+8</strong>) · N3 Mestre de Unguentos (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Leitura do Ânimo</strong></dt><dd><strong>+25</strong> em Percepção Social. Perceber tensão, medo, descontentamento e mudanças coletivas de humor.<br><small>N1 Empatia Social (<strong>+5</strong>) · N2 Olhar de Pastor (<strong>+8</strong>) · N3 Leitor de Multidões (<strong>+12</strong>)</small></dd>',
        '<dt><strong>Instinto de Guerra</strong></dt><dd><strong>+25</strong> em Tática. Ler o campo de batalha em tempo real, identificar pressão, fadiga e oportunidades táticas.<br><small>N1 Analista de Linhas (<strong>+5</strong>) · N2 Tático de Campo (<strong>+8</strong>) · N3 Olho de General (<strong>+12</strong>)</small></dd>',
        '</dl></details>',
      ].join(''),
    },

    casas: {
      name: 'Casas',
      shortLabel: 'Casas',
      category: 'Domínios',
      summary: 'Distribua atributos, administre o tesouro e mobilize as forças da sua Casa.',
      relationsLabel: 'Produção e comércio · Guerras',
      accent: '#5ea88d',
      related: ['producao', 'guerras', 'tempo'],
      journey: 'recursos',
      html: [
        '<h3>Montagem da ficha</h3>',
        '<p>Distribua <strong>300 pontos</strong> entre os sete atributos. Cada atributo vai de 0 a 100 e o Poder pode chegar, no máximo, ao valor da População. Registre os pontos, o tesouro em dragões de ouro, o efetivo recrutado, sua situação de mobilização e a frota.</p>',
        '<table><thead><tr><th scope="col">Atributo</th><th scope="col">Aplicação na mesa</th></tr></thead><tbody>',
        '<tr><th scope="row">Defesa · DEF</th><td>Define os PV estruturais da fortificação. O bônus defensivo corresponde a DEF ÷ 2.</td></tr>',
        '<tr><th scope="row">Influência · INF</th><td>Expressa o peso político da Casa, de insignificante a excepcional. Dívidas prolongadas reduzem esse atributo.</td></tr>',
        '<tr><th scope="row">Lei · LEI</th><td>A faixa de Lei aplica um modificador único à arrecadação bruta, antes dos custos.</td></tr>',
        '<tr><th scope="row">Poder · POD</th><td>Cada ponto permite recrutar até 1.000 soldados. As baixas atingem o efetivo em campo.</td></tr>',
        '<tr><th scope="row">População · POP</th><td>Cada ponto representa 10.000 habitantes. Até 10% da população pode ser recrutada. POP também determina o consumo mensal.</td></tr>',
        '<tr><th scope="row">Riqueza · RIQ</th><td>Cada ponto gera 2.000 dragões de ouro de arrecadação base por semana OFF.</td></tr>',
        '<tr><th scope="row">Terras · TER</th><td>Expressa a extensão dos domínios, de minúsculos a vastíssimos. Multiplique o valor de TER pelo coeficiente regional para calcular a produção de cada recurso.</td></tr>',
        '</tbody></table>',
        '<h3>Tesouro e tributos</h3>',
        '<p>Calcule a receita base com <strong>RIQ × 2.000</strong>. Aplique o modificador de Lei à arrecadação bruta uma vez, antes das despesas. A Casa deve ao suserano 20% da arrecadação base. A Coroa é isenta desse pagamento. Registre os tributos recebidos, as despesas e o saldo do tesouro.</p>',
        '<p>Duas semanas negativas levam à perda de 5 INF por semana de endividamento. Durante um bloqueio naval, três dias OFF consecutivos no ciclo semanal bastam para reduzir em 20% a arrecadação base da Casa bloqueada naquele fechamento.</p>',
        '<table><caption>Custos de Defesa e efeito de Lei por faixa</caption><thead><tr><th scope="col">Pontos no atributo</th><th scope="col">Manutenção semanal de DEF</th><th scope="col">Efeito de LEI na arrecadação</th></tr></thead><tbody>',
        '<tr><th scope="row">0–10</th><td>150 dragões</td><td><strong>−30%</strong></td></tr>',
        '<tr><th scope="row">11–30</th><td>400 dragões</td><td><strong>−15%</strong></td></tr>',
        '<tr><th scope="row">31–50</th><td>1.000 dragões</td><td>0%</td></tr>',
        '<tr><th scope="row">51–70</th><td>2.500 dragões</td><td><strong>+5%</strong></td></tr>',
        '<tr><th scope="row">71–90</th><td>6.000 dragões</td><td><strong>+10%</strong></td></tr>',
        '<tr><th scope="row">91–100</th><td>12.000 dragões</td><td><strong>+15%</strong></td></tr>',
        '</tbody></table>',
        '<p>Consulte cada atributo separadamente. Uma Casa com DEF 40 e LEI 55 paga 1.000 dragões pela defesa e acrescenta 5% à arrecadação bruta.</p>',
        '<h3>Investimentos da semana</h3>',
        '<p>A Casa pode investir até dois pontos por semana, no mesmo atributo ou em dois atributos diferentes, conforme os custos da faixa e a validação da administração. Influência e Terras ficam fora da compra por investimento semanal.</p>',
        '<table><caption>Custo de <strong>+1</strong> ponto, em dragões de ouro, conforme a faixa alcançada</caption><thead><tr><th>Faixa</th><th>DEF</th><th>LEI</th><th>POD</th><th>POP</th><th>RIQ</th></tr></thead><tbody>',
        '<tr><th>0–10</th><td>2.000</td><td>1.000</td><td>2.000</td><td>1.000</td><td>5.000</td></tr>',
        '<tr><th>11–30</th><td>4.000</td><td>2.000</td><td>4.000</td><td>2.000</td><td>10.000</td></tr>',
        '<tr><th>31–50</th><td>7.000</td><td>4.000</td><td>6.000</td><td>4.000</td><td>15.000</td></tr>',
        '<tr><th>51–70</th><td>10.000</td><td>6.000</td><td>8.000</td><td>6.000</td><td>20.000</td></tr>',
        '<tr><th>71–90</th><td>13.000</td><td>8.000</td><td>10.000</td><td>8.000</td><td>25.000</td></tr>',
        '<tr><th>91–100</th><td>15.000</td><td>10.000</td><td>15.000</td><td>10.000</td><td>30.000</td></tr>',
        '</tbody></table>',
        '<h3>Recrutamento e mobilização</h3>',
        '<p>Calcule primeiro a capacidade em soldados. O efetivo disponível depende do recrutamento realizado. Tropas mobilizadas custam 100% da manutenção, e as não mobilizadas custam 50%. A mobilização leva <strong>5 dias OFF</strong>. A desmobilização é imediata quando a tropa está fora de combate e em seus próprios domínios.</p>',
        '<table><caption>Manutenção semanal por 100 integrantes, em dragões de ouro</caption><thead><tr><th scope="col">Tropa</th><th scope="col">Mobilizada</th><th scope="col">Não mobilizada</th></tr></thead><tbody>',
        '<tr><th scope="row">Infantaria</th><td>100</td><td>50</td></tr>',
        '<tr><th scope="row">Arqueiros</th><td>100</td><td>50</td></tr>',
        '<tr><th scope="row">Cavalaria</th><td>250</td><td>125</td></tr>',
        '<tr><th scope="row">Marinheiros</th><td>100</td><td>50</td></tr>',
        '</tbody></table>',
        '<table><caption>Custos e lotação da frota</caption><thead><tr><th scope="col">Por navio</th><th scope="col">Valor</th></tr></thead><tbody>',
        '<tr><th scope="row">Aquisição</th><td>10.000 dragões de ouro</td></tr>',
        '<tr><th scope="row">Manutenção</th><td>500 dragões de ouro por semana</td></tr>',
        '<tr><th scope="row">Tripulação</th><td>100 marinheiros mobilizados ou 50 não mobilizados</td></tr>',
        '<tr><th scope="row">Transporte</th><td>Até 200 soldados embarcados além da tripulação</td></tr>',
        '<tr><th scope="row">Bloqueio</th><td>Mais 100 dragões por dia OFF desde o primeiro dia</td></tr>',
        '</tbody></table>',
        '<details><summary>Exemplo de ficha com 300 pontos</summary><p>Uma Casa da Campina distribui DEF 40, INF 35, LEI 45, POD 35, POP 40, RIQ 45 e TER 60. Seus 400.000 habitantes permitem até 40.000 recrutados pelo limite populacional. Com POD 35, o teto efetivo é de 35.000 soldados.</p><p>A Casa arrecada 90.000 dragões de ouro de base por semana. Se deve tributo ao suserano, o valor é de 18.000 dragões. Uma fortificação de DEF 40 dispõe de 40 PV estruturais e soma <strong>+20</strong> na defesa. A produção e o consumo desta mesma ficha aparecem no exemplo da Campina em Produção e Comércio.</p></details>',
      ].join(''),
    },

    producao: {
      name: 'Produção e comércio',
      shortLabel: 'Produção',
      category: 'Domínios',
      summary: 'Calcule a safra, acompanhe o consumo e negocie os recursos da região.',
      relationsLabel: 'Casas · Tempo',
      accent: '#cfa45c',
      related: ['casas', 'tempo', 'guerras'],
      journey: 'recursos',
      html: [
        '<h3>O que a Casa produz</h3>',
        '<p>A cada mês ON, a Casa registra em <strong>unidades de recurso (UR)</strong> a produção de alimentos, madeira, pedra, metais, tecidos e artigos de luxo. Cada ponto de Terras produz a quantidade indicada na coluna daquele recurso. A região determina o coeficiente.</p>',
        '<p><strong>Produção mensal do recurso = TER × coeficiente regional.</strong> Uma capacidade excelente rende 150 UR por ponto de Terras, boa rende 100, baixa rende 50 e inexistente rende zero.</p>',
        '<table><caption>UR produzidas por ponto de Terras a cada mês ON</caption><thead><tr><th scope="col">Região</th><th scope="col">Alimentos</th><th scope="col">Madeira</th><th scope="col">Pedra</th><th scope="col">Metais</th><th scope="col">Tecidos</th><th scope="col">Luxo</th></tr></thead><tbody>',
        '<tr><th scope="row">Terras da Coroa</th><td>100</td><td>100</td><td>50</td><td>50</td><td>150</td><td>100</td></tr>',
        '<tr><th scope="row">Terras Fluviais</th><td>150</td><td>100</td><td>50</td><td>50</td><td>100</td><td>50</td></tr>',
        '<tr><th scope="row">Campina</th><td>150</td><td>50</td><td>50</td><td>50</td><td>100</td><td>150</td></tr>',
        '<tr><th scope="row">Dorne</th><td>50</td><td>0</td><td>100</td><td>50</td><td>100</td><td>150</td></tr>',
        '<tr><th scope="row">Terras da Tempestade</th><td>100</td><td>150</td><td>100</td><td>50</td><td>50</td><td>50</td></tr>',
        '<tr><th scope="row">Terras Ocidentais</th><td>50</td><td>50</td><td>150</td><td>150</td><td>50</td><td>50</td></tr>',
        '</tbody></table>',
        '<h3>Consumo e escassez</h3>',
        '<p>O consumo usa os <strong>pontos de POP</strong> da ficha. A Casa começa com estoque suficiente para um mês de consumo. Registre o saldo de cada recurso separadamente.</p>',
        '<table><thead><tr><th scope="col">Recurso</th><th scope="col">Consumo mensal</th><th scope="col">Consequência da falta</th></tr></thead><tbody>',
        '<tr><th scope="row">Alimentos</th><td>POP × 100 UR</td><td><strong>−2</strong> POP e <strong>−2</strong> LEI</td></tr>',
        '<tr><th scope="row">Madeira</th><td>POP × 50 UR</td><td><strong>−1</strong> DEF</td></tr>',
        '<tr><th scope="row">Tecidos</th><td>POP × 25 UR</td><td><strong>−1</strong> LEI</td></tr>',
        '<tr><th scope="row">Pedra, metais e luxo</th><td>Sem consumo populacional ordinário</td><td>—</td></tr>',
        '</tbody></table>',
        '<h3>Como fechar o mês</h3>',
        '<ol><li>Multiplique TER pelo coeficiente de cada recurso. Considere a estação para as colheitas.</li><li>Some estoque anterior, produção e compras recebidas. Desconte vendas entregues e o consumo da população.</li><li>Registre os estoques restantes. Se faltar um recurso de consumo obrigatório, aplique sua penalidade na ficha da Casa.</li></ol>',
        '<p>Os estoques podem se acumular sem teto. As partes negociam livremente preços e quantidades, sem imposto próprio de comércio. Em um bloqueio naval, a interrupção das rotas marítimas é imediata. Rotas terrestres continuam disponíveis.</p>',
        '<details><summary>Exemplo de fechamento na Campina</summary><p>Uma Casa com TER 60 e POP 40, em mês de colheita normal, produz 9.000 UR de alimentos e precisa de 4.000 UR. Sem compras ou vendas, seu estoque alimentar cresce em 5.000 UR. O estoque de madeira cresce em 1.000 UR (3.000 produzidas e 2.000 consumidas) e o de tecidos, em 5.000 UR (6.000 produzidas e 1.000 consumidas).</p></details>',
        '<details><summary>Por que Dorne precisa negociar madeira?</summary><p>O coeficiente dornês de madeira é zero. Uma Casa com POP 30 consome 1.500 UR por mês. Ela pode usar o estoque inicial no primeiro fechamento e negociar entregas para sustentar o consumo nos ciclos seguintes. A quantidade negociada depende das reservas que ainda possui.</p></details>',
      ].join(''),
    },

    tempo: {
      name: 'Tempo',
      shortLabel: 'Tempo',
      category: 'Campanha',
      summary: 'Converta o calendário e consulte estações, rotas e prazos de viagem.',
      relationsLabel: 'Produção e comércio · XP',
      accent: '#7aa0c4',
      related: ['producao', 'casas', 'xp', 'guerras'],
      journey: 'semana',
      html: [
        '<h3>O calendário da campanha</h3>',
        '<p><strong>Uma semana real acompanha um mês da história.</strong> OFF é o tempo que passa para os jogadores. ON é o tempo vivido pelos personagens. Cada mês ON tem 30 dias. Para a administração, um mês OFF tem quatro semanas, ou 28 dias reais.</p>',
        '<table><thead><tr><th>Tempo OFF</th><th>Tempo ON</th></tr></thead><tbody>',
        '<tr><td>7 dias</td><td>1 mês</td></tr>',
        '<tr><td>4 semanas</td><td>4 meses</td></tr>',
        '<tr><td>12 semanas</td><td>1 ano</td></tr>',
        '<tr><td>24 semanas</td><td>2 anos</td></tr>',
        '<tr><td>48 semanas</td><td>4 anos</td></tr>',
        '</tbody></table>',
        '<h3>O que acontece quando uma semana fecha?</h3>',
        '<p>A história avança 30 dias. A Casa apura a produção e o consumo do mês ON, fecha as contas da semana e pode investir até dois pontos em atributos elegíveis. Os jogadores comprovam suas cenas para receber XP. O lorde que publica o resumo regional daquele mês ON habilita o bônus semanal previsto no sistema de XP.</p>',
        '<h3>Viagens</h3>',
        '<table><thead><tr><th>Categoria</th><th>Como reconhecer</th></tr></thead><tbody>',
        '<tr><td>Regional</td><td>Origem e destino ficam na mesma região.</td></tr>',
        '<tr><td>Fronteiriça</td><td>A viagem cruza uma fronteira entre regiões vizinhas.</td></tr>',
        '<tr><td>Continental</td><td>O deslocamento percorre grandes distâncias entre regiões. O prazo normal mais longo é de 12 horas OFF.</td></tr>',
        '</tbody></table>',
        '<p>Identifique o percurso e o meio de transporte. As modalidades são cavalo individual, comitiva, viagem marítima e voo de dragão. O clima pode aumentar o tempo do trajeto. Para um dragão, a viagem também interrompe a recuperação de PV enquanto durar o deslocamento.</p>',
        '<table><thead><tr><th>Meio de viagem</th><th>Regional</th><th>Fronteiriça</th><th>Continental</th></tr></thead><tbody>',
        '<tr><td>Cavalo individual</td><td>2 h</td><td>4 h</td><td>8 h</td></tr>',
        '<tr><td>Comitiva</td><td>3 h</td><td>6 h</td><td>12 h</td></tr>',
        '<tr><td>Marítima</td><td>2 h</td><td>3 h</td><td>6 h</td></tr>',
        '<tr><td>Dragão</td><td>30 min</td><td>1 h</td><td>2 h</td></tr>',
        '</tbody></table>',
        '<p>Todos os prazos são OFF. No inverno, multiplique a duração normal por 1,5. Uma comitiva em viagem continental leva 12 horas em condições normais e 18 horas no inverno.</p>',
        '<h3>Estações de Westeros</h3>',
        '<p>A cada quatro semanas OFF, uma rolagem de <strong>1d100</strong> determina a estação em todo o continente. A ambientação acompanha a região. O mesmo inverno pode trazer nevascas no Norte e frio mais brando em Dorne.</p>',
        '<table><thead><tr><th>Rolagem</th><th>Estação</th><th>Colheitas</th><th>Viagens</th></tr></thead><tbody>',
        '<tr><td>01–15</td><td>Inverno</td><td><strong>−50%</strong></td><td><strong>+50%</strong> de duração</td></tr>',
        '<tr><td>16–32</td><td>Primavera</td><td><strong>+50%</strong></td><td>Duração normal</td></tr>',
        '<tr><td>33–50</td><td>Outono</td><td><strong>−15%</strong></td><td>Duração normal</td></tr>',
        '<tr><td>51–100</td><td>Verão</td><td>Produção normal</td><td>Duração normal</td></tr>',
        '</tbody></table>',
        '<p>As colheitas rendem <strong>50% a menos no inverno</strong> e <strong>50% a mais na primavera</strong>. Por exemplo, uma colheita-base de 2.000 unidades rende 1.000 no inverno ou 3.000 na primavera. Aplique o efeito na produção e só então compare o resultado ao consumo da população.</p>',
        '<h3>Prazos que continuam em tempo real</h3>',
        '<table><thead><tr><th>Acontecimento</th><th>Prazo OFF</th></tr></thead><tbody>',
        '<tr><td>Repouso do dragão</td><td>30 minutos por recuperação de 10 PV de desgaste e de ferimentos, simultaneamente.</td></tr>',
        '<tr><td>Mobilização de tropas</td><td>5 dias.</td></tr>',
        '<tr><td>Bloqueio naval com efeito na arrecadação</td><td>3 dias consecutivos no mesmo ciclo semanal.</td></tr>',
        '</tbody></table>',
      ].join(''),
    },

    dragoes: {
      name: 'Dragões',
      shortLabel: 'Dragões',
      category: 'Conflito',
      summary: 'Conheça as dez feras, reivindique um dragão e resolva combates em voo.',
      relationsLabel: 'Habilidades · Guerras',
      accent: '#d6786b',
      related: ['habilidades', 'guerras', 'casas', 'tempo'],
      journey: 'batalha',
      html: [
        '<h3>Os dez dragões</h3>',
        '<p>Os dragões antigos estão dispersos. A reivindicação de cada fera pelos personagens define quais Casas terão cavaleiros e como as forças se distribuirão durante a rebelião.</p>',
        '<section class="atlas-dragon-gallery" aria-label="Bestiário ilustrado">',
        '<div class="atlas-dragon-choices" role="group" aria-label="Escolher dragão">',
        '<button type="button" class="atlas-dragon-choice" data-name="Vermithor" data-alt="Vermithor de escamas bronzeadas e asas abertas, levantando poeira sobre as rochas." aria-pressed="true"><img src="/bestiario/vermithor-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Vermithor</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Silverwing" data-alt="Silverwing de asas prateadas, em voo sobre um vale cortado por um rio." aria-pressed="false"><img src="/bestiario/silverwing-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Silverwing</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Dreamfyre" data-alt="Dreamfyre azul-clara, pousada na rocha diante de montanhas nevadas." aria-pressed="false"><img src="/bestiario/dreamfyre-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Dreamfyre</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Syrax" data-alt="Syrax de escamas douradas, junto à maré e a uma fortaleza costeira." aria-pressed="false"><img src="/bestiario/syrax-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Syrax</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Tessarion" data-alt="Tessarion azul-cobalto com crista de cobre, de asas abertas sob nuvens escuras." aria-pressed="false"><img src="/bestiario/tessarion-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Tessarion</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Seasmoke" data-alt="Seasmoke de asas claras, planando sobre o mar e as falésias." aria-pressed="false"><img src="/bestiario/seasmoke-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Seasmoke</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Moondancer" data-alt="Moondancer verde-clara, sobrevoando uma cidade ao entardecer." aria-pressed="false"><img src="/bestiario/moondancer-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Moondancer</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Morghul" data-alt="Morghul negro, de olhos vermelhos, pousado numa praia sob o céu de tempestade." aria-pressed="false"><img src="/bestiario/morghul-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Morghul</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Shrykos" data-alt="Shrykos vermelha, em voo sobre montanhas e lagos ao pôr do sol." aria-pressed="false"><img src="/bestiario/shrykos-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Shrykos</span></button>',
        '<button type="button" class="atlas-dragon-choice" data-name="Morning" data-alt="Morning rosa com espinhos negros, na areia molhada de uma praia." aria-pressed="false"><img src="/bestiario/morning-mini.webp" alt="" width="90" height="54" loading="lazy"><span>Morning</span></button>',
        '</div>',
        '<figure class="atlas-dragon-figure">',
        '<a class="atlas-dragon-zoom" href="/bestiario/vermithor.webp" target="_blank" rel="noopener" aria-label="Ampliar a arte de Vermithor em nova aba">',
        '<img class="atlas-dragon-art" src="/bestiario/vermithor.webp" alt="Vermithor de escamas bronzeadas e asas abertas, levantando poeira sobre as rochas.">',
        '<span class="atlas-dragon-zoom-label">Ampliar arte</span>',
        '</a>',
        '<figcaption class="atlas-dragon-caption" aria-live="polite">',
        '<div><small class="atlas-dragon-size"></small><strong class="atlas-dragon-name">Vermithor</strong></div>',
        '<dl class="atlas-dragon-stats"></dl>',
        '</figcaption>',
        '</figure>',
        '</section>',
        '<table class="atlas-dragon-table"><caption>Ficha de combate por dragão</caption><thead><tr><th>Dragão</th><th>Porte</th><th>PV</th><th>Ataque</th><th>Defesa ou esquiva</th></tr></thead><tbody>',
        '<tr><th>Vermithor</th><td>Ancião Colossal</td><td>250</td><td><strong>+40</strong></td><td><strong>+40</strong> Defesa</td></tr>',
        '<tr><th>Silverwing</th><td>Anciã Colossal</td><td>250</td><td><strong>+35</strong></td><td><strong>+35</strong> Defesa</td></tr>',
        '<tr><th>Dreamfyre</th><td>Anciã Colossal</td><td>250</td><td><strong>+30</strong></td><td><strong>+34</strong> Esquiva</td></tr>',
        '<tr><th>Syrax</th><td>Antiga Gigante</td><td>200</td><td><strong>+25</strong></td><td><strong>+28</strong> Defesa</td></tr>',
        '<tr><th>Tessarion</th><td>Antiga Gigante</td><td>200</td><td><strong>+28</strong></td><td><strong>+29</strong> Esquiva</td></tr>',
        '<tr><th>Seasmoke</th><td>Antigo Gigante</td><td>200</td><td><strong>+32</strong></td><td><strong>+35</strong> Esquiva</td></tr>',
        '<tr><th>Moondancer</th><td>Adulta Grande</td><td>150</td><td><strong>+22</strong></td><td><strong>+24</strong> Esquiva</td></tr>',
        '<tr><th>Morghul</th><td>Adulto Grande</td><td>150</td><td><strong>+26</strong></td><td><strong>+27</strong> Defesa</td></tr>',
        '<tr><th>Shrykos</th><td>Adulta Grande</td><td>150</td><td><strong>+20</strong></td><td><strong>+22</strong> Defesa</td></tr>',
        '<tr><th>Morning</th><td>Adulta Grande</td><td>150</td><td><strong>+18</strong></td><td><strong>+20</strong> Esquiva</td></tr>',
        '</tbody></table>',
        '<h3>Doma e reivindicação</h3>',
        '<p>O personagem precisa ter sangue valiriano. São elegíveis os Targaryen, os Blackfyre, os Velaryon e os bastardos Targaryen. O teste usa <strong>1d20</strong>. Cada cena de aproximação rende <strong>+1</strong>, até três cenas, com uma por dia.</p>',
        '<p>Antes de rolar, confirme com a moderação a dificuldade individual da fera e o bônus ou a penalidade de linhagem. Os registros consultados divergem nos modificadores de Targaryen, Blackfyre, bastardos e Velaryon.</p>',
        '<table><thead><tr><th>Tentativa</th><th>Rolagem</th><th>Consequência da falha</th></tr></thead><tbody>',
        '<tr><th>Primeira</th><td>Teste com os bônus aplicáveis</td><td>O personagem pode tentar novamente e sai ileso.</td></tr>',
        '<tr><th>Segunda</th><td>Teste com penalidade de <strong>−3</strong></td><td>Resta a terceira tentativa.</td></tr>',
        '<tr><th>Terceira</th><td>Teste com penalidade de <strong>−3</strong></td><td>O personagem corre risco de morte.</td></tr>',
        '</tbody></table>',
        '<h3>Duelo entre dragões</h3>',
        '<ol><li>Cada dragão rola <strong>1d10 puro</strong> para iniciativa. Quem obtiver o maior resultado começa. Em caso de empate, repita a rolagem. Uma rodada de duelo compreende as duas cenas, A e B.</li>',
        '<li>O atacante rola <strong>1d100 + Ataque natural</strong>. Cavaleiro de Dragões acrescenta <strong>+10</strong> quando aplicável. O defensor rola <strong>1d100 + Defesa ou Esquiva natural</strong>, conforme sua ficha. Dragão Belicoso acrescenta <strong>+10</strong> quando aplicável.</li>',
        '<li>Se o ataque superar a defesa, o alvo perde PV iguais à diferença entre os totais. O empate favorece o defensor.</li>',
        '<li>Depois de resolver o dano, cada dragão em voo perde <strong>5 PV por rodada</strong> por desgaste.</li></ol>',
        '<p><strong>Exemplo.</strong> Morghul rola 68 e soma 26 de Ataque, totalizando 94. Tessarion rola 55 e soma 29 de Esquiva, totalizando 84. Tessarion perde 10 PV pelo ataque. Se ambos terminarem a rodada em voo, cada um perde mais 5 PV por desgaste.</p>',
        '<details><summary>Fuga e combate com vários dragões</summary>',
        '<p>Fugir ocupa a ação de ataque. Quem foge usa <strong>1d100 + Defesa ou Esquiva</strong>, com <strong>+10</strong> de Dragão Belicoso se aplicável. Quem persegue usa <strong>1d100 + Ataque</strong>, com <strong>+10</strong> de Cavaleiro de Dragões se aplicável. Um total igual ou superior ao do perseguidor permite escapar. Uma falha causa dano pela diferença.</p>',
        '<p>Quando há vários dragões, cada um rola sua própria iniciativa e decide individualmente se vai fugir. Resolva cada oposição à fuga separadamente. Cada dragão pode defender-se de todos os ataques recebidos. A superioridade numérica, por si só, não acrescenta bônus à rolagem.</p></details>',
        '<h3>Balistas</h3>',
        '<p>A iniciativa usa <strong>1d10 puro</strong>. O maior resultado começa e empates pedem nova rolagem. Cada balista realiza um disparo por rodada. O equipamento usa <strong>1d100</strong> sem modificador próprio. Some o bônus individual do operador. Caçador de Dragões alcança <strong>+50</strong> no nível 3 e vale para o humano operando a artilharia. O dragão faz uma defesa separada contra cada disparo. Várias balistas podem escolher o mesmo alvo.</p>',
        '<p>Um dragão pode dedicar sua ação ofensiva a destruir uma balista. Precisa atingir total de ataque <strong>70 ou superior</strong> e pode destruir até uma por rodada. Para fugir, enfrenta uma oposição por balista que ainda possa disparar e precisa vencer todas as oposições. A tentativa de impedir a retirada consome o disparo da rodada. Cada ataque que superar a fuga causa dano pela diferença e impede a retirada. Se nenhuma balista puder disparar, a retirada é livre. Cada navio comporta até uma balista naval, com as mesmas regras.</p>',
        '<h3>Dragões na guerra</h3>',
        '<p>Cada dragão atua como unidade independente e tem uma ação ofensiva por rodada. Resolva as ações dos dragões e da artilharia antes da rodada de combate convencional. O porte determina o efeito da ação contra o alvo escolhido.</p>',
        '<table><caption>Efeito do porte sobre tropas e estruturas</caption><thead><tr><th>Porte</th><th>Baixas nas tropas</th><th>Dano à estrutura</th></tr></thead><tbody>',
        '<tr><th>Ancião Colossal</th><td>Ataque total × 5</td><td>Diferença × 3</td></tr>',
        '<tr><th>Antigo Gigante</th><td>Ataque total × 4</td><td>Diferença × 2</td></tr>',
        '<tr><th>Adulto Grande</th><td>Ataque total × 3</td><td>Diferença × 1</td></tr>',
        '</tbody></table>',
        '<details open><summary>Contra exércitos e guarnições</summary>',
        '<p>Role <strong>1d100 + Ataque natural + bônus aplicáveis</strong> e multiplique o total pelo coeficiente do porte. As tropas sofrem as baixas diretamente, até o limite do contingente disponível. Uma guarnição protegida sofre 50% das baixas. Quando a estrutura chega a 0 PV, passa a sofrer 100%.</p>',
        '<p>As tropas convencionais só podem atacar um dragão que tenha pousado a 0 PV por desgaste. Nesse caso, ambos os lados rolam <strong>1d100 puro</strong>. Um resultado superior das tropas mata o dragão.</p></details>',
        '<details><summary>Contra fortificações</summary>',
        '<p>O dragão rola <strong>1d100 + Ataque natural + bônus aplicáveis</strong>. A fortificação rola <strong>1d100 + metade da Defesa da Casa (DEF ÷ 2)</strong>. Se o ataque superar a defesa, multiplique a diferença pelo coeficiente estrutural do porte. O empate favorece a fortificação.</p>',
        '<p>A estrutura começa com PV iguais à DEF. A 0 PV, a fortificação é rompida. Ao fim da guerra, cada 4 PV estruturais perdidos custam 1 ponto permanente de DEF à Casa.</p></details>',
        '<details><summary>Contra frotas</summary>',
        '<p>Role <strong>1d100 + Ataque natural + bônus aplicáveis</strong>. Localize o maior limiar alcançado na linha do dragão. Cada navio destruído perde 100 marinheiros e até 200 soldados que estiverem embarcados.</p>',
        '<table><caption>Total mínimo para destruir navios na rodada</caption><thead><tr><th>Porte</th><th>1 navio</th><th>2 navios</th><th>3 navios</th><th>4 navios</th></tr></thead><tbody>',
        '<tr><th>Ancião Colossal</th><td>50</td><td>80</td><td>110</td><td>140</td></tr>',
        '<tr><th>Antigo Gigante</th><td>50</td><td>90</td><td>130</td><td>—</td></tr>',
        '<tr><th>Adulto Grande</th><td>50</td><td>100</td><td>—</td><td>—</td></tr>',
        '</tbody></table>',
        '<p>Um total inferior a 50 deixa a frota intacta nessa ação. As balistas dos navios seguem o módulo de balistas.</p></details>',
        '<h3>Derrota e recuperação</h3>',
        '<table><thead><tr><th>O que reduziu os PV a zero?</th><th>Resultado</th></tr></thead><tbody>',
        '<tr><th>Dano de combate</th><td>O dragão morre.</td></tr>',
        '<tr><th>Desgaste do voo</th><td>O dragão faz pouso forçado. Só pode defender-se, com <strong>1d100 puro</strong>. Qualquer dano recebido nessa condição é fatal.</td></tr>',
        '</tbody></table>',
        '<p>A morte do cavaleiro rompe o vínculo com o dragão. Para um dragão vivo, cada <strong>30 minutos OFF em repouso</strong> recuperam até 10 PV de desgaste e até 10 PV de ferimentos, simultaneamente, respeitando as perdas de cada tipo e o limite da ficha. Voo, viagem e combate interrompem o repouso. Com PV positivos, o dragão já pode retornar.</p>',
        '<p><strong>Exemplo.</strong> Se faltam 15 PV por desgaste e 6 por ferimentos, os primeiros 30 minutos OFF de repouso recuperam 10 de desgaste e os 6 de ferimentos. Restam 5 de desgaste para o próximo período.</p>',
      ].join(''),
    },

    guerras: {
      name: 'Guerras',
      shortLabel: 'Guerras',
      category: 'Conflito',
      summary: 'Resolva batalhas terrestres e navais, cercos e bloqueios.',
      relationsLabel: 'Casas · Dragões',
      accent: '#c96f67',
      related: ['casas', 'dragoes', 'producao', 'tempo'],
      journey: 'batalha',
      html: [
        '<h3>Antes da primeira rodada</h3>',
        '<p>Consulte os efetivos na ficha da Casa. Cada ponto de Poder permite recrutar até 1.000 soldados, respeitado o teto de 10% dos habitantes. A mobilização leva cinco dias OFF. Tropas mobilizadas passam a consumir o custo integral de manutenção. A desmobilização é imediata em domínios próprios e fora de combate.</p>',
        '<h3>Uma rodada em terra</h3>',
        '<p>Quando há dragões ou artilharia, resolva suas ações antes do confronto convencional e atualize as forças que ainda podem lutar. Cada lado então rola <strong>1d100</strong> e soma os modificadores aplicáveis. Compare os contingentes disponíveis para identificar a faixa de superioridade.</p>',
        '<table><thead><tr><th>Razão entre a força maior e a menor</th><th>Bônus da força maior</th></tr></thead><tbody>',
        '<tr><td>Menos de 1,5 vez</td><td><strong>+0</strong></td></tr>',
        '<tr><td>A partir de 1,5 vez</td><td><strong>+10</strong></td></tr>',
        '<tr><td>A partir de 2 vezes</td><td><strong>+20</strong></td></tr>',
        '<tr><td>A partir de 3 vezes</td><td><strong>+30</strong></td></tr>',
        '</tbody></table>',
        '<p>Use o maior bônus numérico alcançado. A administração pode conceder <strong>+10</strong> por vantagem tática, como terreno favorável ou surpresa. Esse bônus se aplica uma única vez. Habilidades pertinentes entram conforme a ficha, sem duplicar bônus de comando. Em posição fortificada, acrescente o bônus defensivo de <strong>DEF ÷ 2</strong>.</p>',
        '<table><thead><tr><th>Resultado</th><th>Consequência</th></tr></thead><tbody>',
        '<tr><td>Vencedor da rodada</td><td>Perde 5% de seu efetivo.</td></tr>',
        '<tr><td>Perdedor da rodada</td><td>Perde 10% de seu efetivo.</td></tr>',
        '<tr><td>Retirada voluntária</td><td>Perde 5% dos soldados restantes.</td></tr>',
        '</tbody></table>',
        '<p>O combate terrestre termina quando um lado perde 50% de seu efetivo inicial, recua ou se rende.</p>',
        '<details><summary>Exemplo de uma rodada terrestre</summary><p>Uma Casa entra na rodada com 3.000 soldados contra 2.000. Tem exatamente 1,5 vez a força adversária e recebe <strong>+10</strong>. Os totais ficam em 72 contra 65. A vencedora perde 150 soldados (5% de 3.000), e a derrotada perde 200 (10% de 2.000). Restam 2.850 contra 1.800 para a rodada seguinte.</p></details>',
        '<h3>Fortificações e cercos</h3>',
        '<p>Os PV estruturais iniciais correspondem à DEF da Casa. Durante um cerco, o bônus defensivo sofre redução de 10 por dia OFF até chegar a zero. O dano estrutural de um ataque é registrado à parte. Quando os PV chegam a zero, há uma brecha. Ao fim da guerra, a Casa perde permanentemente 1 ponto de DEF para cada 4 PV estruturais perdidos.</p>',
        '<p>Uma fortificação com DEF 40 começa com 40 PV estruturais e concede <strong>+20</strong> à defesa. Se perder 12 PV por dano, a perda permanente será de 3 DEF ao fim da guerra.</p>',
        '<h3>Batalhas navais</h3>',
        '<p>Cada frota rola <strong>1d100 por rodada</strong>. Conte os navios para determinar a superioridade numérica. A frota vencedora perde 5% dos navios e a perdedora, 10%. Arredonde as perdas para cima. Se a vencedora tinha um único navio, ele permanece em serviço.</p>',
        '<p>Cada navio mobilizado exige 100 marinheiros e pode transportar até 200 soldados. Um navio custa 10.000 dragões e tem manutenção semanal de 500 dragões. Quando um dragão destrói um navio mobilizado, a Casa perde seus 100 marinheiros e os soldados que estiverem a bordo, até o limite de transporte. A balista naval ocupa no máximo uma posição por navio e segue a regra de balista contra dragão.</p>',
        '<h3>Bloqueio naval</h3>',
        '<table><thead><tr><th>Quando</th><th>O que registrar</th></tr></thead><tbody>',
        '<tr><td>Desde o início</td><td>Comércio e reforços por mar ficam interrompidos. Rotas terrestres permanecem disponíveis.</td></tr>',
        '<tr><td>A cada dia OFF</td><td>A Casa bloqueadora paga 100 dragões por navio empregado, além da manutenção semanal.</td></tr>',
        '<tr><td>No fechamento semanal</td><td>Com ao menos 3 dias consecutivos de bloqueio dentro do ciclo, a Casa bloqueada perde 20% de sua arrecadação base, uma vez naquele fechamento.</td></tr>',
        '</tbody></table>',
        '<details><summary>Exemplo de bloqueio e fechamento</summary><p>Quatro navios passam três dias seguidos bloqueando um porto dentro da mesma semana. A operação custa 4 × 3 × 100 = 1.200 dragões adicionais. Se a Casa bloqueada tem arrecadação base de 60.000 dragões, a penalidade naquele fechamento é de 12.000. Se o bloqueio durasse dois dias, já haveria interrupção do comércio marítimo e custos para a frota, mas a arrecadação ainda não sofreria o desconto.</p></details>',
      ].join(''),
    },
  };

  const MODULE_ORDER = ['xp', 'habilidades', 'casas', 'producao', 'tempo', 'dragoes', 'guerras'];

  const JOURNEYS = {
    semana: {
      title: 'Fechar a semana',
      description: 'Do calendário aos registros de XP e da Casa.',
      steps: [
        ['tempo', 'Sete dias OFF encerram um mês ON. A estação segue o ciclo de quatro semanas OFF.'],
        ['xp', 'Conte as cenas comprovadas. Com oito cenas, o personagem recebe 15 XP. Se for o Lorde e publicar o resumo mensal, recebe 25 XP ao todo.'],
        ['habilidades', 'Some o prêmio ao saldo. Com 85 XP anteriores e mais 15, o personagem pode elevar uma de suas habilidades do nível 0 ao nível 1.'],
        ['casas', 'No mesmo fechamento, calcule arrecadação, tributos e manutenção.'],
        ['producao', 'Registre as entradas e o consumo do mês ON nos estoques da Casa.'],
      ],
    },
    recursos: {
      title: 'Abastecer uma Casa',
      description: 'Das terras e da estação ao saldo de recursos.',
      steps: [
        ['casas', 'Terras determina a capacidade produtiva. População define quantas unidades a Casa consome.'],
        ['tempo', 'Aplique a estação vigente à colheita. No inverno, os alimentos produzidos caem pela metade.'],
        ['producao', 'Compare produção e consumo por recurso. Use os estoques e as trocas entre Casas para cobrir um déficit.'],
      ],
    },
    batalha: {
      title: 'Conduzir uma batalha',
      description: 'Da mobilização às perdas de uma rodada.',
      steps: [
        ['casas', 'Confira o contingente recrutado e reserve cinco dias OFF para a mobilização.'],
        ['tempo', 'Consulte o prazo de deslocamento e o efeito da estação sobre a viagem.'],
        ['habilidades', 'Consulte o bônus individual do operador de artilharia ou do cavaleiro quando a regra da ação permitir.'],
        ['dragoes', 'Resolva dragões e artilharia antes da batalha convencional. Desconte as perdas e aplique o desgaste de voo ao fim da rodada.'],
        ['guerras', 'Compare os contingentes que ainda podem lutar. Aplique superioridade numérica, resolva a rodada e registre as perdas na ficha da Casa.'],
      ],
    },
  };

  const TABS = [
    { id: 'inicio', label: 'Visão geral' },
    ...MODULE_ORDER.map((id) => ({ id, label: MODULES[id].shortLabel })),
    { id: 'conexoes', label: 'Conexões' },
  ];

  const REGION_COEFFS = [
    { name: 'Terras da Coroa', values: [100, 100, 50, 50, 150, 100] },
    { name: 'Terras Fluviais', values: [150, 100, 50, 50, 100, 50] },
    { name: 'Campina', values: [150, 50, 50, 50, 100, 150] },
    { name: 'Dorne', values: [50, 0, 100, 50, 100, 150] },
    { name: 'Terras da Tempestade', values: [100, 150, 100, 50, 50, 50] },
    { name: 'Terras Ocidentais', values: [50, 50, 150, 150, 50, 50] },
  ];

  const SEASONS = [
    { name: 'Verão', mult: 1 },
    { name: 'Outono', mult: 0.85 },
    { name: 'Inverno', mult: 0.5 },
    { name: 'Primavera', mult: 1.5 },
  ];

  const RESOURCES = [
    { name: 'Alimentos', popMult: 100 },
    { name: 'Madeira', popMult: 50 },
    { name: 'Pedra', popMult: 0 },
    { name: 'Metais', popMult: 0 },
    { name: 'Tecidos', popMult: 25 },
    { name: 'Luxo', popMult: 0 },
  ];

  let searchIndexCache = null;

  function buildSearchIndex() {
    if (searchIndexCache) return searchIndexCache;
    const parser = new DOMParser();
    const entries = [];

    for (const moduleId of MODULE_ORDER) {
      const mod = MODULES[moduleId];
      const doc = parser.parseFromString(mod.html, 'text/html');
      let secIdx = -1;
      let itemIdx = 0;

      for (const h of doc.querySelectorAll('h3')) {
        h.dataset.num = String(++secIdx);
      }

      let currentEntry = {
        moduleId,
        targetId: null,
        title: mod.name,
        text: mod.summary,
      };
      entries.push(currentEntry);

      for (const el of doc.body.querySelectorAll('h3, p, li, tr, summary, h4, dt, dd')) {
        if (el.tagName === 'SUMMARY' || el.tagName === 'DT') {
          currentEntry = {
            moduleId,
            targetId: `atlas-item-${itemIdx++}`,
            title: el.textContent.trim(),
            text: '',
          };
          entries.push(currentEntry);
        } else if (el.tagName === 'H3') {
          currentEntry = {
            moduleId,
            targetId: `atlas-sec-${el.dataset.num}`,
            title: el.textContent.trim(),
            text: '',
          };
          entries.push(currentEntry);
        } else {
          currentEntry.text += ` ${el.textContent.trim()}`;
        }
      }
    }

    searchIndexCache = entries;
    return entries;
  }

  function renderOverviewHtml() {
    return `
      <section class="atlas-overview">
        <div class="atlas-section is-first">
          <div class="atlas-eyebrow">Guia de consulta</div>
          <h3>Os sete sistemas</h3>

          <div class="atlas-cards-grid">
            ${MODULE_ORDER.map((id) => {
              const mod = MODULES[id];
              return `
                <button type="button" class="atlas-module-card" data-atlas-open="${id}">
                  <h4>${escapeHtml(mod.name)}</h4>
                  <p>${escapeHtml(mod.summary)}</p>
                  <div class="atlas-card-rel">${escapeHtml(mod.relationsLabel)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="atlas-section">
          <div class="atlas-eyebrow">Na mesa de jogo</div>
          <h3>Sistemas em ação</h3>
          <div class="atlas-routes-grid">
            ${Object.entries(JOURNEYS)
              .map(
                ([jId, j]) => `
                  <button type="button" class="atlas-route-card" data-atlas-journey="${jId}">
                    <strong>${escapeHtml(j.title)}</strong>
                    <small>${escapeHtml(j.description)}</small>
                  </button>
                `,
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  function renderSimulatorHtml(journeyId) {
    if (journeyId === 'semana') {
      return `
        <section class="atlas-sim" data-atlas-sim="semana">
          <h3>Calcule o XP da semana</h3>
          <div class="atlas-sim-controls">
            <label class="atlas-sim-field" for="atlas-sim-scenes">
              <span>Cenas comprovadas</span>
              <input id="atlas-sim-scenes" type="number" min="0" step="1" value="8" />
            </label>
            <label class="atlas-sim-check" for="atlas-sim-lord">
              <input id="atlas-sim-lord" type="checkbox" />
              <span>Lorde com resumo mensal publicado</span>
            </label>
          </div>
          <output id="atlas-sim-xp-out" class="atlas-sim-output" aria-live="polite"></output>
        </section>
      `;
    }

    if (journeyId === 'recursos') {
      return `
        <section class="atlas-sim" data-atlas-sim="recursos">
          <h3>Experimente um fechamento mensal</h3>
          <p class="atlas-sim-note">Veja o saldo antes de estoques e trocas. Os valores iniciais são um exemplo.</p>
          <div class="atlas-sim-controls">
            <label class="atlas-sim-field" for="atlas-sim-region">
              <span>Região</span>
              <select id="atlas-sim-region">
                ${REGION_COEFFS.map(
                  (r, idx) => `<option value="${idx}"${r.name === 'Dorne' ? ' selected' : ''}>${escapeHtml(r.name)}</option>`,
                ).join('')}
              </select>
            </label>
            <label class="atlas-sim-field" for="atlas-sim-ter">
              <span>TER</span>
              <input id="atlas-sim-ter" type="number" min="0" max="100" value="40" />
            </label>
            <label class="atlas-sim-field" for="atlas-sim-pop">
              <span>POP</span>
              <input id="atlas-sim-pop" type="number" min="0" max="100" value="40" />
            </label>
            <label class="atlas-sim-field" for="atlas-sim-season">
              <span>Estação</span>
              <select id="atlas-sim-season">
                ${SEASONS.map((s, idx) => `<option value="${idx}">${escapeHtml(s.name)}</option>`).join('')}
              </select>
            </label>
          </div>
          <div id="atlas-sim-resource-table" aria-live="polite"></div>
        </section>
      `;
    }

    return '';
  }

  function renderConnectionsHtml(activeJourneyId) {
    const journeyId = Object.prototype.hasOwnProperty.call(JOURNEYS, activeJourneyId) ? activeJourneyId : 'semana';
    const journey = JOURNEYS[journeyId];

    return `
      <section class="atlas-connections">
        <div class="atlas-detail-head">
          <div class="atlas-eyebrow">Guia de jogo</div>
          <h2>Como os sistemas se conectam</h2>
          <p class="atlas-lede">Acompanhe uma situação de jogo e abra as regras usadas em cada etapa.</p>
        </div>

        <div class="atlas-routes-grid" role="tablist" aria-label="Situações de jogo">
          ${Object.entries(JOURNEYS)
            .map(
              ([jId, j]) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${String(jId === journeyId)}"
                  class="atlas-route-card${jId === journeyId ? ' is-active' : ''}"
                  data-atlas-journey="${jId}"
                >
                  <strong>${escapeHtml(j.title)}</strong>
                  <small>${escapeHtml(j.description)}</small>
                </button>
              `,
            )
            .join('')}
        </div>

        <div class="atlas-panel">
          <h3>${escapeHtml(journey.title)}</h3>
          <div class="atlas-steps">
            ${journey.steps
              .map(
                ([modId, text], index) => `
                  <div class="atlas-step">
                    <span class="atlas-step-num">${index + 1}</span>
                    <div class="atlas-step-body">
                      <button type="button" class="atlas-inline-link" data-atlas-open="${modId}">${escapeHtml(MODULES[modId].name)}</button>
                      <p>${escapeHtml(text)}</p>
                    </div>
                  </div>
                `,
              )
              .join('')}
          </div>
        </div>

        ${renderSimulatorHtml(journeyId)}
      </section>
    `;
  }

  function renderModuleHtml(moduleId) {
    const mod = MODULES[moduleId];
    return `
      <article class="atlas-detail">
        <header class="atlas-detail-head">
          <div class="atlas-eyebrow">${escapeHtml(mod.category)}</div>
          <h2>${escapeHtml(mod.name)}</h2>
          <p class="atlas-lede">${escapeHtml(mod.summary)}</p>
        </header>

        <div class="atlas-read-grid">
          <div class="atlas-body">${mod.html}</div>
          <aside class="atlas-aside" aria-label="Navegação do sistema">
            <div class="atlas-aside-group">
              <strong>Neste sistema</strong>
              <nav class="atlas-toc" aria-label="Seções deste sistema"></nav>
            </div>
            <div class="atlas-aside-group">
              <strong>Sistemas relacionados</strong>
              <div class="atlas-related-links">
                ${mod.related
                  .map(
                    (relId) => `
                      <button type="button" class="atlas-aside-btn" data-atlas-open="${relId}">
                        ${escapeHtml(MODULES[relId].name)}
                      </button>
                    `,
                  )
                  .join('')}
                <button type="button" class="atlas-aside-btn is-accent" data-atlas-journey="${mod.journey}">
                  Ver exemplo de jogo
                </button>
              </div>
            </div>
          </aside>
        </div>
      </article>
    `;
  }

  function bindDragonGallery(panelEl) {
    const gallery = panelEl.querySelector('.atlas-dragon-gallery');
    const tableBody = panelEl.querySelector('.atlas-dragon-table tbody');
    if (!gallery || !tableBody) return;

    const rows = [...tableBody.rows];
    const buttons = [...gallery.querySelectorAll('.atlas-dragon-choice')];
    const zoom = gallery.querySelector('.atlas-dragon-zoom');
    const art = gallery.querySelector('.atlas-dragon-art');
    const nameEl = gallery.querySelector('.atlas-dragon-name');
    const sizeEl = gallery.querySelector('.atlas-dragon-size');
    const statsEl = gallery.querySelector('.atlas-dragon-stats');

    function display(button) {
      const name = button.dataset.name;
      const row = rows.find((r) => r.cells[0]?.textContent.trim() === name);
      if (!row) return;
      const fields = [...row.cells].map((c) => c.textContent.trim());
      const [value, defense] = fields[4].split(' ');
      const source = `/bestiario/${name.toLowerCase()}.webp`;

      art.src = source;
      art.alt = button.dataset.alt || name;
      zoom.href = source;
      zoom.setAttribute('aria-label', `Ampliar a arte de ${name} em nova aba`);
      nameEl.textContent = name;
      sizeEl.textContent = fields[1];
      statsEl.innerHTML = [
        ['PV', fields[2]],
        ['Ataque', fields[3]],
        [defense || 'Defesa', value || '—'],
      ]
        .map(([label, stat]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(stat)}</dd></div>`)
        .join('');

      buttons.forEach((choice) => choice.setAttribute('aria-pressed', String(choice === button)));
    }

    buttons.forEach((btn) => btn.addEventListener('click', () => display(btn)));
    if (buttons[0]) display(buttons[0]);
  }

  function bindSimulator(panelEl) {
    const simEl = panelEl.querySelector('.atlas-sim');
    if (!simEl) return;

    const type = simEl.dataset.atlasSim;
    if (type === 'semana') {
      const scenesInput = simEl.querySelector('#atlas-sim-scenes');
      const lordInput = simEl.querySelector('#atlas-sim-lord');
      const output = simEl.querySelector('#atlas-sim-xp-out');

      function updateXp() {
        const n = scenesInput.valueAsNumber;
        if (!Number.isInteger(n) || n < 0) {
          output.textContent = 'Informe um número inteiro de cenas.';
          return;
        }
        const base = n === 0 ? 0 : n <= 5 ? 10 : n <= 10 ? 15 : 30;
        const total = base + (lordInput.checked ? 10 : 0);
        output.textContent = `${total} XP na semana`;
      }

      simEl.addEventListener('input', updateXp);
      updateXp();
      return;
    }

    if (type === 'recursos') {
      const regionSelect = simEl.querySelector('#atlas-sim-region');
      const terInput = simEl.querySelector('#atlas-sim-ter');
      const popInput = simEl.querySelector('#atlas-sim-pop');
      const seasonSelect = simEl.querySelector('#atlas-sim-season');
      const tableContainer = simEl.querySelector('#atlas-sim-resource-table');

      function updateResources() {
        const ter = terInput.valueAsNumber;
        const pop = popInput.valueAsNumber;
        if (![ter, pop].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) {
          tableContainer.innerHTML = '<p class="atlas-sim-error">Use valores inteiros de 0 a 100 para TER e POP.</p>';
          return;
        }
        const coeff = REGION_COEFFS[Number(regionSelect.value)]?.values || REGION_COEFFS[0].values;
        const seasonMult = SEASONS[Number(seasonSelect.value)]?.mult ?? 1;

        tableContainer.innerHTML = `
          <div class="atlas-table-wrap">
            <table>
              <thead>
                <tr><th>Recurso</th><th>Produção</th><th>Consumo</th><th>Saldo (UR)</th></tr>
              </thead>
              <tbody>
                ${RESOURCES.map((res, idx) => {
                  const produced = ter * coeff[idx] * (idx === 0 ? seasonMult : 1);
                  const consumed = pop * res.popMult;
                  const diff = produced - consumed;
                  const cls = diff < 0 ? ' class="atlas-val-neg"' : diff > 0 ? ' class="atlas-val-pos"' : '';
                  return `
                    <tr>
                      <th scope="row">${escapeHtml(res.name)}</th>
                      <td>${produced.toLocaleString('pt-BR')}</td>
                      <td>${consumed.toLocaleString('pt-BR')}</td>
                      <td${cls}>${diff > 0 ? '+' : ''}${diff.toLocaleString('pt-BR')}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
      }

      simEl.addEventListener('input', updateResources);
      updateResources();
    }
  }

  function enhanceModuleDom(panelEl, moduleId) {
    const bodyEl = panelEl.querySelector('.atlas-body');
    const tocEl = panelEl.querySelector('.atlas-toc');
    if (!bodyEl) return;

    bodyEl.querySelectorAll('summary, dt').forEach((el, idx) => {
      el.id = `atlas-item-${idx}`;
    });

    const headings = [...bodyEl.querySelectorAll('h3')];
    headings.forEach((h, idx) => {
      const id = `atlas-sec-${idx}`;
      h.id = id;
      if (tocEl) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'atlas-toc-link';
        btn.textContent = h.textContent;
        btn.addEventListener('click', () => {
          h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        tocEl.appendChild(btn);
      }
    });

    bodyEl.querySelectorAll('table').forEach((table) => {
      if (table.parentElement?.classList.contains('atlas-table-wrap')) return;
      const wrap = document.createElement('div');
      wrap.className = 'atlas-table-wrap';
      table.before(wrap);
      wrap.appendChild(table);
    });

    if (moduleId === 'dragoes') {
      bindDragonGallery(panelEl);
    }
  }

  function mountSystemsAtlas(rootEl) {
    if (!rootEl || rootEl.dataset.atlasMounted === '1') return;
    rootEl.dataset.atlasMounted = '1';

    let activeTab = 'inicio';
    let activeJourney = 'semana';

    rootEl.innerHTML = `
      <div class="atlas-shell">
        <div class="atlas-toolbar">
          <div class="atlas-tabs-bar" role="tablist" aria-label="Abas de sistemas">
            ${TABS.map(
              (tab) => `
                <button
                  type="button"
                  role="tab"
                  id="atlas-tab-${tab.id}"
                  class="atlas-tab-btn${tab.id === activeTab ? ' is-active' : ''}"
                  data-atlas-tab="${tab.id}"
                  aria-selected="${String(tab.id === activeTab)}"
                  aria-controls="atlas-tabpanel"
                >${escapeHtml(tab.label)}</button>
              `,
            ).join('')}
          </div>

          <div class="atlas-search-wrap">
            <label class="atlas-search-box" for="atlas-search-input">
              <input
                id="atlas-search-input"
                type="search"
                autocomplete="off"
                placeholder="Buscar regra, dragão, habilidade…"
                aria-label="Buscar nos sistemas"
              />
              <button type="button" id="atlas-search-clear" class="atlas-search-clear hidden" aria-label="Limpar busca">&times;</button>
            </label>
            <div id="atlas-search-results" class="atlas-search-results hidden" role="listbox" aria-label="Resultados da busca"></div>
          </div>
        </div>

        <div
          id="atlas-tabpanel"
          class="atlas-tabpanel"
          role="tabpanel"
          aria-labelledby="atlas-tab-inicio"
          tabindex="0"
        ></div>
      </div>
    `;

    const tabButtons = [...rootEl.querySelectorAll('[data-atlas-tab]')];
    const panelEl = rootEl.querySelector('#atlas-tabpanel');
    const searchInput = rootEl.querySelector('#atlas-search-input');
    const searchClear = rootEl.querySelector('#atlas-search-clear');
    const searchResults = rootEl.querySelector('#atlas-search-results');

    function closeSearchDropdown() {
      searchResults.classList.add('hidden');
    }

    function openTab(tabId, { targetId = null, journeyId = null, scrollTop = true } = {}) {
      const validTab = TABS.some((t) => t.id === tabId) ? tabId : 'inicio';
      activeTab = validTab;
      if (journeyId && Object.prototype.hasOwnProperty.call(JOURNEYS, journeyId)) {
        activeJourney = journeyId;
      }

      tabButtons.forEach((btn) => {
        const isCurrent = btn.dataset.atlasTab === activeTab;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-selected', String(isCurrent));
      });
      panelEl.setAttribute('aria-labelledby', `atlas-tab-${activeTab}`);

      if (activeTab === 'inicio') {
        panelEl.innerHTML = renderOverviewHtml();
      } else if (activeTab === 'conexoes') {
        panelEl.innerHTML = renderConnectionsHtml(activeJourney);
        bindSimulator(panelEl);
      } else {
        panelEl.innerHTML = renderModuleHtml(activeTab);
        enhanceModuleDom(panelEl, activeTab);
      }

      if (targetId) {
        const dest = panelEl.querySelector(`#${CSS.escape(targetId)}`);
        if (dest) {
          for (let cur = dest; cur && cur !== panelEl; cur = cur.parentElement) {
            if (cur.tagName === 'DETAILS') cur.open = true;
          }
          dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (scrollTop) {
        rootEl.closest('.landing-tab-page')?.scrollTo({ top: 0, behavior: 'auto' });
      }
    }

    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        closeSearchDropdown();
        openTab(btn.dataset.atlasTab);
      });
      btn.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabButtons.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          tabButtons[nextIdx].focus();
          openTab(tabButtons[nextIdx].dataset.atlasTab);
        }
      });
    });

    panelEl.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-atlas-open]');
      if (openBtn) {
        openTab(openBtn.dataset.atlasOpen);
        return;
      }

      const journeyBtn = e.target.closest('[data-atlas-journey]');
      if (journeyBtn) {
        openTab('conexoes', { journeyId: journeyBtn.dataset.atlasJourney });
      }
    });

    function runSearch() {
      const raw = searchInput.value.trim();
      const q = normalizeText(raw);
      searchClear.classList.toggle('hidden', raw.length === 0);

      if (!q) {
        closeSearchDropdown();
        return;
      }

      const all = buildSearchIndex();
      const matches = all
        .filter((entry) => normalizeText(`${entry.title} ${entry.text}`).includes(q))
        .sort(
          (a, b) =>
            Number(normalizeText(b.title).includes(q)) - Number(normalizeText(a.title).includes(q)),
        )
        .slice(0, 14);

      if (matches.length === 0) {
        searchResults.innerHTML =
          '<p class="atlas-search-empty">Nenhuma regra encontrada. Experimente “fortificação”, “madeira” ou “desgaste”.</p>';
      } else {
        searchResults.innerHTML = matches
          .map((item) => {
            const normText = normalizeText(item.text);
            const idx = normText.indexOf(q);
            const start = idx > 35 ? idx - 35 : 0;
            const snippet = item.text.trim().slice(start, start + 115);
            return `
              <button
                type="button"
                role="option"
                class="atlas-search-result"
                data-res-module="${item.moduleId}"
                data-res-target="${escapeHtml(item.targetId || '')}"
              >
                <strong>${escapeHtml(item.title)}</strong>
                <small>${escapeHtml(MODULES[item.moduleId].name)}${snippet ? ` · ${start ? '…' : ''}${escapeHtml(snippet)}` : ''}</small>
              </button>
            `;
          })
          .join('');
      }
      searchResults.classList.remove('hidden');
    }

    searchInput.addEventListener('input', runSearch);
    searchInput.addEventListener('focus', () => {
      if (searchInput.value.trim()) runSearch();
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSearchDropdown();
        searchInput.blur();
      }
    });
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      searchClear.classList.add('hidden');
      closeSearchDropdown();
      searchInput.focus();
    });

    searchResults.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-res-module]');
      if (!btn) return;
      const moduleId = btn.dataset.resModule;
      const targetId = btn.dataset.resTarget || null;
      closeSearchDropdown();
      openTab(moduleId, { targetId, scrollTop: !targetId });
    });

    document.addEventListener('click', (e) => {
      if (!rootEl.querySelector('.atlas-search-wrap')?.contains(e.target)) {
        closeSearchDropdown();
      }
    });

    openTab('inicio', { scrollTop: false });
  }

  window.initSystemsAtlas = function initSystemsAtlas() {
    const container = document.querySelector('#tab-sistemas .tab-container');
    if (container) mountSystemsAtlas(container);
  };
})();
