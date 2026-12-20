window.WESTEROS_DATA = {
  viewBox: { width: 1800, height: 1120 },

  beyondTheWall: {
    name: 'Terras de Sempre Inverno',
    labelPos: { x: 245, y: 48 },
    wallPath: 'M 248 112 Q 318 117 392 108',
    paths: [
      'M 85 0 L 425 0 L 418 32 L 402 58 L 392 86 L 392 108 Q 318 117 248 112 L 222 96 L 195 102 L 165 88 L 125 94 L 96 72 L 78 36 Z',
    ],
  },

  essosRegions: [
    {
      id: 'free-cities',
      name: 'As Cidades Livres',
      color: '#cfe6dd',
      stroke: '#6c857c',
      labelPos: { x: 875, y: 635 },
      paths: [
        'M 695 455 L 745 435 L 805 452 L 865 445 L 945 458 L 1035 455 L 1085 495 L 1075 595 L 1055 685 L 995 735 L 905 745 L 855 805 L 805 845 L 745 832 L 712 785 L 685 725 L 705 665 L 675 612 L 685 535 Z',
        // Ilha de Tyrosh
        'M 698 812 L 712 808 L 716 822 L 702 826 Z',
      ],
    },
    {
      id: 'old-valyria',
      name: 'Antiga Valíria',
      color: '#eba9a2',
      stroke: '#8a5853',
      labelPos: { x: 965, y: 845 },
      paths: [
        'M 855 805 L 905 745 L 995 735 L 1055 685 L 1145 715 L 1185 775 L 1145 825 L 1065 825 L 995 855 L 955 925 L 915 965 L 875 945 L 895 885 L 835 885 L 805 845 Z',
        'M 885 985 L 915 980 L 925 1025 L 892 1032 Z',
      ],
    },
    {
      id: 'dothraki-sea',
      name: 'O Mar Dothraki',
      color: '#eee6cc',
      stroke: '#8c8369',
      labelPos: { x: 1365, y: 585 },
      paths: [
        'M 1035 455 L 1145 415 L 1265 375 L 1385 365 L 1515 385 L 1635 415 L 1765 395 L 2400 410 L 2400 725 L 1725 715 L 1605 695 L 1465 705 L 1355 755 L 1245 775 L 1185 775 L 1145 715 L 1055 685 L 1075 595 L 1085 495 Z',
      ],
    },
    {
      id: 'old-ghis',
      name: 'Antiga Ghis e Baía dos Escravos',
      color: '#f2dd8a',
      stroke: '#948342',
      labelPos: { x: 1295, y: 955 },
      paths: [
        'M 1115 865 L 1225 855 L 1325 875 L 1415 845 L 1515 855 L 1545 925 L 1465 985 L 1345 1015 L 1215 1025 L 1135 975 L 1095 915 Z',
      ],
    },
    {
      id: 'red-waste',
      name: 'Deserto Vermelho e Qarth',
      color: '#f0c4a0',
      stroke: '#966d4c',
      labelPos: { x: 1585, y: 805 },
      paths: [
        'M 1465 705 L 1605 695 L 1725 715 L 1745 815 L 1685 915 L 1585 955 L 1515 925 L 1465 855 L 1415 845 L 1435 765 Z',
      ],
    },
    {
      id: 'yi-ti',
      name: 'Yi Ti',
      color: '#e8e6df',
      stroke: '#88867f',
      labelPos: { x: 1765, y: 885 },
      paths: [
        'M 1725 715 L 2400 725 L 2400 1045 L 1715 1035 L 1685 915 L 1745 815 Z',
      ],
    },
    {
      id: 'ib',
      name: 'Ibben',
      color: '#dceaf5',
      stroke: '#7c92a3',
      labelPos: { x: 1225, y: 265 },
      paths: [
        'M 1145 245 L 1235 215 L 1305 225 L 1315 275 L 1255 315 L 1175 325 L 1135 285 Z',
      ],
    },
    {
      id: 'stepstones',
      name: 'Os Degraus',
      color: '#c9b89c',
      stroke: '#75664e',
      labelPos: { x: 612, y: 978 },
      paths: [
        'M 568 955 L 584 950 L 588 964 L 572 968 Z',
        'M 596 966 L 614 960 L 618 974 L 600 978 Z',
        'M 628 954 L 646 948 L 652 962 L 634 966 Z',
        'M 642 978 L 658 974 L 662 988 L 646 992 Z',
      ],
    },
    {
      id: 'summer-islands',
      name: 'Ilhas de Verão',
      color: '#b0d4a4',
      stroke: '#5e7d54',
      labelPos: { x: 475, y: 1085 },
      paths: [
        'M 405 1072 L 455 1065 L 478 1088 L 435 1105 L 395 1095 Z',
        'M 488 1078 L 535 1072 L 548 1096 L 502 1106 Z',
      ],
    },
    {
      id: 'great-moraq',
      name: 'Grande Moraq e Leng',
      color: '#a8cf9e',
      stroke: '#5a7a52',
      labelPos: { x: 1555, y: 1065 },
      paths: [
        // Grande Moraq
        'M 1465 1045 L 1535 1018 L 1595 1032 L 1618 1075 L 1585 1110 L 1485 1112 L 1445 1085 Z',
        // Pequena Moraq
        'M 1408 1068 L 1432 1060 L 1438 1086 L 1412 1094 Z',
        // Ilha de Leng
        'M 1665 1015 L 1695 1005 L 1712 1042 L 1692 1072 L 1662 1058 Z',
        // Marahai
        'M 1625 1086 L 1648 1082 L 1652 1098 L 1628 1102 Z',
      ],
    },
    {
      id: 'thousand-islands',
      name: 'As Mil Ilhas',
      color: '#cfd9d4',
      stroke: '#6c7a74',
      labelPos: { x: 1585, y: 318 },
      paths: [
        'M 1525 322 L 1542 316 L 1546 328 L 1528 332 Z',
        'M 1554 314 L 1572 308 L 1578 322 L 1558 326 Z',
        'M 1586 320 L 1608 312 L 1614 328 L 1592 332 Z',
        'M 1622 310 L 1642 304 L 1646 320 L 1626 324 Z',
        'M 1568 334 L 1586 330 L 1590 342 L 1572 345 Z',
      ],
    },
  ],

  seas: [
    { name: 'Baía de Gelo', x: 165, y: 142 },
    { name: 'Baía das Focas', x: 478, y: 162 },
    { name: 'Mar Trêmulo', x: 865, y: 275 },
    { name: 'Mar Trêmulo', x: 1545, y: 185 },
    { name: 'Baía da Água Ardente', x: 96, y: 422 },
    { name: 'A Mordida', x: 405, y: 446 },
    { name: 'Mar do Poente', x: 52, y: 690 },
    { name: 'Mar Estreito', x: 605, y: 715 },
    { name: 'Baía da Água Negra', x: 454, y: 706 },
    { name: 'Baía dos Naufrágios', x: 522, y: 868 },
    { name: 'Mar de Dorne', x: 418, y: 954 },
    { name: 'Mar de Verão', x: 565, y: 1025 },
    { name: 'Baía dos Escravos', x: 1295, y: 825 },
    { name: 'Mar de Jade', x: 1685, y: 1065 },
  ],

  rivers: [
    // Westeros
    { name: 'Rio Faca Branca', path: 'M 310 218 Q 326 276 334 328 Q 340 362 344 386' },
    { name: 'Tridente (Ramo Verde)', path: 'M 284 486 Q 292 528 308 574 Q 326 608 368 626' },
    { name: 'Tridente (Ramo Vermelho)', path: 'M 218 634 Q 252 626 286 616 Q 312 606 326 600' },
    { name: 'Tridente (Ramo Azul)', path: 'M 244 552 Q 268 574 294 592 Q 312 598 326 600' },
    { name: 'Torrente da Água Negra', path: 'M 278 708 Q 332 716 396 716' },
    { name: 'Rio Vago (Mander)', path: 'M 294 794 Q 254 834 204 868 Q 164 892 124 898' },
    { name: 'Rio Sangueverde', path: 'M 365 1018 Q 434 1012 496 998' },
    // Essos
    { name: 'Rio Roine (Rhoyne)', path: 'M 945 485 Q 912 555 875 628 Q 842 715 812 818' },
    { name: 'Rio Skahazadhan', path: 'M 1495 765 Q 1425 795 1365 832 Q 1335 855 1315 875' },
  ],

  forests: [
    // Westeros
    { name: 'Floresta Assombrada', cx: 318, cy: 88, rx: 48, ry: 18 },
    { name: 'Mata de Lobos', cx: 214, cy: 256, rx: 42, ry: 54 },
    { name: 'Pântanos do Gargalo', cx: 274, cy: 456, rx: 32, ry: 28 },
    { name: 'Mata de Rei', cx: 412, cy: 748, rx: 32, ry: 20 },
    { name: 'Mata de Chuva', cx: 456, cy: 892, rx: 28, ry: 22 },
    // Essos
    { name: 'Floresta de Qohor', cx: 1015, cy: 545, rx: 46, ry: 58 },
  ],

  mountains: [
    // Presas de Gelo (Para Lá da Muralha)
    { name: 'Presas de Gelo', x: 185, y: 68, s: 1.05 },
    { name: 'Presas de Gelo', x: 208, y: 78, s: 1.0 },
    { name: 'Presas de Gelo', x: 226, y: 84, s: 0.9 },
    // Colinas do Norte
    { name: 'Colinas do Norte', x: 365, y: 215, s: 0.9 },
    { name: 'Colinas do Norte', x: 382, y: 224, s: 0.8 },
    // Montanhas da Lua (Vale)
    { name: 'Montanhas da Lua', x: 362, y: 548, s: 1.05 },
    { name: 'Montanhas da Lua', x: 382, y: 558, s: 1.15 },
    { name: 'Montanhas da Lua', x: 404, y: 546, s: 1.1 },
    { name: 'Montanhas da Lua', x: 424, y: 562, s: 1.0 },
    { name: 'Montanhas da Lua', x: 392, y: 580, s: 0.95 },
    // Colinas Ocidentais
    { name: 'Colinas Ocidentais', x: 196, y: 658, s: 0.95 },
    { name: 'Colinas Ocidentais', x: 214, y: 672, s: 1.0 },
    { name: 'Colinas Ocidentais', x: 178, y: 688, s: 0.9 },
    // Montanhas Vermelhas (Dorne)
    { name: 'Montanhas Vermelhas', x: 256, y: 942, s: 1.1 },
    { name: 'Montanhas Vermelhas', x: 282, y: 936, s: 1.2 },
    { name: 'Montanhas Vermelhas', x: 308, y: 932, s: 1.15 },
    { name: 'Montanhas Vermelhas', x: 334, y: 946, s: 1.1 },
    { name: 'Montanhas Vermelhas', x: 294, y: 956, s: 1.0 },
    // Montanhas Pintadas (Essos)
    { name: 'Montanhas Pintadas', x: 1035, y: 745, s: 1.25 },
    { name: 'Montanhas Pintadas', x: 1068, y: 758, s: 1.3 },
    { name: 'Montanhas Pintadas', x: 1102, y: 748, s: 1.2 },
    // Montanhas dos Ossos (Essos — fronteira com Yi Ti)
    { name: 'Montanhas dos Ossos', x: 1712, y: 475, s: 1.4 },
    { name: 'Montanhas dos Ossos', x: 1726, y: 535, s: 1.45 },
    { name: 'Montanhas dos Ossos', x: 1718, y: 598, s: 1.5 },
    { name: 'Montanhas dos Ossos', x: 1732, y: 662, s: 1.45 },
    { name: 'Montanhas dos Ossos', x: 1720, y: 728, s: 1.4 },
    { name: 'Montanhas dos Ossos', x: 1706, y: 792, s: 1.35 },
  ],

  lakes: [
    {
      name: 'Olho de Deus (Ilha das Faces)',
      path: 'M 326 644 C 338 640 346 648 344 660 C 342 672 332 676 322 670 C 314 664 316 648 326 644 Z',
      island: 'M 328 655 L 334 653 L 335 660 L 329 661 Z',
    },
  ],

  greatHouses: [
    {
      id: 'stark',
      regionName: 'O Norte',
      houseName: 'Casa Stark',
      seat: 'Winterfell',
      motto: 'O Inverno Está Chegando',
      crestUrl: 'https://wiki.geloefogo.com/images/d/d9/Stark_de_Winterfell.png',
      color: '#b8a582',
      stroke: '#594b34',
      labelPos: { x: 278, y: 295 },
      paths: [
        'M 248 112 Q 318 117 392 108 L 412 128 L 408 158 L 435 178 L 480 185 L 495 215 L 478 242 L 455 248 L 460 282 L 435 305 L 445 335 L 428 365 L 445 382 L 425 398 L 388 395 L 368 415 L 352 435 L 325 445 L 315 478 L 302 505 L 252 508 L 235 488 L 195 475 L 155 482 L 105 478 L 88 462 L 108 442 L 145 442 L 175 428 L 195 405 L 170 398 L 138 408 L 102 398 L 82 372 L 92 342 L 75 318 L 95 292 L 128 292 L 125 258 L 148 232 L 138 205 L 158 192 L 195 202 L 218 178 L 222 145 Z',
        'M 178 152 L 196 148 L 204 162 L 190 174 L 174 166 Z',
        'M 455 96 L 478 92 L 488 112 L 474 134 L 452 124 Z',
        'M 442 74 L 456 72 L 458 84 L 444 86 Z',
      ],
    },
    {
      id: 'arryn',
      regionName: 'O Vale de Arryn',
      houseName: 'Casa Arryn',
      seat: 'Ninho da Águia',
      motto: 'Tão Alto Como a Honra',
      crestUrl: 'https://wiki.geloefogo.com/images/9/95/Casa_Arryn_do_Ninho_da_%C3%81guia.png',
      color: '#8aa4b3',
      stroke: '#3c505e',
      labelPos: { x: 432, y: 562 },
      paths: [
        // Vale com Os Dedos recortados e Baía dos Caranguejos
        'M 326 496 L 358 492 L 392 486 L 424 476 L 468 468 L 444 488 L 486 480 L 456 502 L 502 496 L 468 518 L 516 516 L 478 538 L 518 544 L 488 564 L 520 572 L 498 592 L 468 596 L 492 612 L 472 628 L 448 618 L 424 624 L 404 634 L 385 636 L 368 622 L 352 602 L 358 578 L 340 554 L 325 530 Z',
        // As Três Irmãs (Irmã Longa, Irmã Doce, Irmã Pequena)
        'M 352 468 L 366 464 L 370 472 L 354 475 Z',
        'M 374 462 L 390 459 L 394 467 L 378 469 Z',
        'M 398 465 L 410 463 L 412 470 L 400 472 Z',
        // Pebble & Paps
        'M 426 462 L 436 460 L 438 467 L 428 468 Z',
        'M 476 458 L 486 456 L 488 462 L 478 464 Z',
      ],
    },
    {
      id: 'tully',
      regionName: 'Terras Fluviais',
      houseName: 'Casa Tully',
      seat: 'Correrrio',
      motto: 'Família, Dever, Honra',
      crestUrl: 'https://wiki.geloefogo.com/images/7/7f/Tully_de_Correrrio.png',
      color: '#88869e',
      stroke: '#403e54',
      labelPos: { x: 288, y: 598 },
      paths: [
        // Com Cabo das Águias ao noroeste
        'M 252 508 L 302 505 L 326 496 L 325 530 L 340 554 L 358 578 L 352 602 L 368 622 L 385 636 L 365 654 L 345 674 L 315 688 L 285 692 L 265 675 L 252 652 L 235 642 L 222 618 L 210 594 L 228 572 L 224 548 L 204 542 L 198 532 L 222 526 L 240 520 Z',
      ],
    },
    {
      id: 'greyjoy',
      regionName: 'Ilhas de Ferro',
      houseName: 'Casa Greyjoy',
      seat: 'Pyke',
      motto: 'Nós Não Semeamos',
      crestUrl: 'https://wiki.geloefogo.com/images/4/42/Greyjoy_de_Pyke.png',
      color: '#8a8275',
      stroke: '#3d3830',
      labelPos: { x: 132, y: 562 },
      paths: [
        // Grande Wyk (formato em C envolvendo Velha Wyk)
        'M 94 542 L 112 536 L 116 544 L 106 550 L 112 558 L 126 556 L 128 564 L 104 568 L 92 558 Z',
        // Velha Wyk
        'M 114 544 L 124 542 L 126 550 L 116 552 Z',
        // Blacktyde (norte)
        'M 134 532 L 148 530 L 150 537 L 136 539 Z',
        // Orkmont
        'M 130 544 L 142 542 L 146 550 L 132 553 Z',
        // Harlaw (leste)
        'M 150 544 L 164 540 L 168 556 L 156 562 L 148 554 Z',
        // Pyke (sul, curvada)
        'M 126 568 L 144 562 L 148 572 L 134 578 L 124 574 Z',
        // Saltcliffe (sudoeste)
        'M 106 572 L 118 570 L 120 578 L 108 580 Z',
        // Luz Solitária (extremo oeste)
        'M 72 548 L 78 546 L 80 552 L 73 554 Z',
      ],
    },
    {
      id: 'lannister',
      regionName: 'Terras Ocidentais',
      houseName: 'Casa Lannister',
      seat: 'Rochedo Casterly',
      motto: 'Ouça-me Rugir!',
      crestUrl: 'https://wiki.geloefogo.com/images/c/c1/CLannister_de_Rochedo_Casterly.png',
      color: '#d4b464',
      stroke: '#705822',
      labelPos: { x: 175, y: 695 },
      paths: [
        'M 178 598 L 210 594 L 222 618 L 235 642 L 252 652 L 265 675 L 260 704 L 242 728 L 228 756 L 205 772 L 175 782 L 142 786 L 118 776 L 106 752 L 102 722 L 116 694 L 104 668 L 116 646 L 138 632 L 152 612 Z',
        'M 116 624 L 128 620 L 130 638 L 118 642 Z',
      ],
    },
    {
      id: 'targaryen',
      regionName: 'Terras da Coroa',
      houseName: 'Casa Targaryen',
      seat: 'Porto Real',
      motto: 'Fogo e Sangue',
      crestUrl: 'https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png',
      color: '#b85048',
      stroke: '#5e201b',
      labelPos: { x: 400, y: 698 },
      paths: [
        // Ponta da Garra Rachada + Baía da Água Negra + Gancho de Massey curvado
        'M 385 636 L 408 628 L 435 616 L 468 622 L 502 612 L 496 634 L 462 652 L 438 666 L 422 686 L 418 708 L 444 716 L 474 708 L 486 694 L 496 714 L 482 734 L 462 742 L 476 756 L 456 772 L 425 768 L 385 762 L 352 752 L 342 722 L 345 674 L 365 654 Z',
        // Pedra do Dragão
        'M 476 672 L 492 668 L 495 680 L 480 684 Z',
        // Derivamarca (Driftmark)
        'M 452 678 L 470 676 L 472 686 L 454 688 Z',
        // Ilha da Garra
        'M 504 638 L 516 636 L 518 646 L 506 648 Z',
      ],
    },
    {
      id: 'tyrell',
      regionName: 'A Campina',
      houseName: 'Casa Tyrell',
      seat: 'Jardim de Cima',
      motto: 'Crescendo Fortes',
      crestUrl: 'https://wiki.geloefogo.com/images/2/24/Tyrell_de_Fortaleza_das_%C3%81guas_Claras.png',
      color: '#7da66c',
      stroke: '#355229',
      labelPos: { x: 235, y: 848 },
      paths: [
        // Com foz do Vago e Enseada Sussurrante até Vilavelha
        'M 142 786 L 175 782 L 205 772 L 228 756 L 242 728 L 260 704 L 265 675 L 285 692 L 315 688 L 345 674 L 342 722 L 352 752 L 355 788 L 342 824 L 332 862 L 318 898 L 285 918 L 248 928 L 212 945 L 185 968 L 165 985 L 135 988 L 116 974 L 124 956 L 136 942 L 118 948 L 96 958 L 90 936 L 96 912 L 108 886 L 128 866 L 122 838 L 108 815 L 118 776 Z',
        // A Árvore (The Arbor)
        'M 64 1002 L 88 996 L 98 1018 L 80 1034 L 58 1022 Z',
        // Ilhas Escudo (4 ilhas na foz do Vago)
        'M 86 838 L 96 836 L 98 844 L 88 846 Z',
        'M 100 842 L 110 840 L 112 848 L 102 850 Z',
        'M 88 852 L 98 850 L 100 858 L 90 860 Z',
        'M 102 854 L 112 852 L 114 860 L 104 862 Z',
      ],
    },
    {
      id: 'baratheon',
      regionName: 'Terras da Tempestade',
      houseName: 'Casa Baratheon',
      seat: 'Ponta Tempestade',
      motto: 'Nossa é a Fúria',
      crestUrl: 'https://wiki.geloefogo.com/images/5/54/Baratheon_Ponta_Tempestade.png',
      color: '#c4a65e',
      stroke: '#635124',
      labelPos: { x: 422, y: 842 },
      paths: [
        'M 352 752 L 385 762 L 425 768 L 456 772 L 476 792 L 468 818 L 486 838 L 502 862 L 486 888 L 495 908 L 468 922 L 432 918 L 395 928 L 352 932 L 318 898 L 332 862 L 342 824 L 355 788 Z',
        'M 502 802 L 522 798 L 528 824 L 512 838 L 498 824 Z',
        'M 498 906 L 514 904 L 518 920 L 502 924 Z',
      ],
    },
    {
      id: 'martell',
      regionName: 'Dorne',
      houseName: 'Casa Martell',
      seat: 'Lançassolar',
      motto: 'Insubmissos, Não Curvados, Não Quebrados',
      crestUrl: 'https://wiki.geloefogo.com/images/2/2d/Martell_de_Lan%C3%A7assolar.png',
      color: '#d48d55',
      stroke: '#73441f',
      labelPos: { x: 345, y: 1008 },
      paths: [
        // Com o Braço Partido recortado a leste
        'M 212 945 L 248 928 L 285 918 L 318 898 L 352 932 L 368 962 L 408 972 L 455 968 L 495 958 L 526 952 L 516 968 L 542 968 L 524 984 L 544 994 L 518 1014 L 492 1034 L 448 1046 L 392 1044 L 348 1054 L 295 1052 L 248 1058 L 205 1048 L 188 1024 L 185 968 Z',
        // Ghaston Grey (no Mar de Dorne)
        'M 392 944 L 402 942 L 404 949 L 394 951 Z',
      ],
    },
  ],

  vassalHouses: [
    // O Norte (Stark)
    { id: 'umber', name: 'Casa Umber', seat: 'Última Lareira', regionId: 'stark', x: 378, y: 174 , crestUrl: 'https://wiki.geloefogo.com/images/3/33/Umber_da_%C3%9Altima_Lareira.png' },
    { id: 'karstark', name: 'Casa Karstark', seat: 'Karhold', regionId: 'stark', x: 454, y: 204 , crestUrl: 'https://wiki.geloefogo.com/images/a/a0/Karstark_de_Karhold.gif' },
    { id: 'bolton', name: 'Casa Bolton', seat: 'Forte do Pavor', regionId: 'stark', x: 386, y: 256 , crestUrl: 'https://wiki.geloefogo.com/images/7/76/Bolton.png' },
    { id: 'mormont', name: 'Casa Mormont', seat: 'Ilha dos Ursos', regionId: 'stark', x: 188, y: 162 , crestUrl: 'https://wiki.geloefogo.com/images/7/79/Mormont_da_Ilha_dos_Ursos.gif' },
    { id: 'glover', name: 'Casa Glover', seat: 'Bosque Profundo', regionId: 'stark', x: 212, y: 222 , crestUrl: 'https://wiki.geloefogo.com/images/a/a0/Glover_de_Bosque_Profundo.png' },
    { id: 'tallhart', name: 'Casa Tallhart', seat: 'Praça de Torrhen', regionId: 'stark', x: 222, y: 312 , crestUrl: 'https://wiki.geloefogo.com/images/b/b1/Tallhart_da_Pra%C3%A7a_de_Torrhen.gif' },
    { id: 'cerwyn', name: 'Casa Cerwyn', seat: 'Castelo Cerwyn', regionId: 'stark', x: 292, y: 325 , crestUrl: 'https://wiki.geloefogo.com/images/b/b0/Cerwyn_de_Castelo_Cerwyn.gif' },
    { id: 'hornwood', name: 'Casa Hornwood', seat: 'Hornwood', regionId: 'stark', x: 368, y: 316 , crestUrl: 'https://wiki.geloefogo.com/images/6/63/Hornwood_de_Hornwood.gif' },
    { id: 'manderly', name: 'Casa Manderly', seat: 'Porto Branco', regionId: 'stark', x: 342, y: 388 , crestUrl: 'https://wiki.geloefogo.com/images/0/0a/Manderly_de_Porto_Branco.png' },
    { id: 'dustin', name: 'Casa Dustin', seat: 'Vila Acidentada', regionId: 'stark', x: 218, y: 368 , crestUrl: 'https://wiki.geloefogo.com/images/0/0f/Dustin_de_Vila_Acidentada.gif' },
    { id: 'ryswell', name: 'Casa Ryswell', seat: 'Os Regatos', regionId: 'stark', x: 148, y: 356 , crestUrl: 'https://wiki.geloefogo.com/images/4/4e/Ryswell_dos_Regatos.png' },
    { id: 'flint', name: 'Casa Flint', seat: 'Dedo de Pederneira', regionId: 'stark', x: 146, y: 462 , crestUrl: 'https://wiki.geloefogo.com/images/b/b9/Flint_do_Dedo_de_Pederneira.gif' },
    { id: 'reed', name: 'Casa Reed', seat: 'Atalaia da Água Cinzenta', regionId: 'stark', x: 274, y: 446 , crestUrl: 'https://wiki.geloefogo.com/images/0/0e/Reed_da_Atalaia_da_%C3%81gua_Cinzenta.png' },

    // O Vale (Arryn)
    { id: 'royce', name: 'Casa Royce', seat: 'Pedrarruna', regionId: 'arryn', x: 478, y: 584 , crestUrl: 'https://wiki.geloefogo.com/images/5/52/Royce-de_Pedrarruna.png' },
    { id: 'corbray', name: 'Casa Corbray', seat: 'Lar do Coração', regionId: 'arryn', x: 422, y: 536 , crestUrl: 'https://wiki.geloefogo.com/images/a/a0/Corbray_de_Lar_do_Cora%C3%A7%C3%A3o.png' },
    { id: 'baelish', name: 'Casa Baelish', seat: 'Os Dedos', regionId: 'arryn', x: 448, y: 492 , crestUrl: 'https://wiki.geloefogo.com/images/e/e5/Baelish-dos-Dedos.png' },
    { id: 'hunter', name: 'Casa Hunter', seat: 'Salão do Arco Longo', regionId: 'arryn', x: 464, y: 546 , crestUrl: 'https://wiki.geloefogo.com/images/1/1a/Hunter_de_Solar_de_Longarco.png' },
    { id: 'waynwood', name: 'Casa Waynwood', seat: 'Ferrocarvalho', regionId: 'arryn', x: 434, y: 598 , crestUrl: 'https://wiki.geloefogo.com/images/c/c9/Waynwood_de_Ferrobles.png' },
    { id: 'redfort', name: 'Casa Redfort', seat: 'Forte Vermelho', regionId: 'arryn', x: 392, y: 586 , crestUrl: 'https://wiki.geloefogo.com/images/f/ff/Redfort_de_Forte_Vermelho.png' },
    { id: 'grafton', name: 'Casa Grafton', seat: 'Vila Gaivota', regionId: 'arryn', x: 472, y: 614 , crestUrl: 'https://wiki.geloefogo.com/images/2/2e/Grafton_de_Vila_Gaivota.png' },
    { id: 'belmore', name: 'Casa Belmore', seat: 'Cantoforte', regionId: 'arryn', x: 374, y: 534 , crestUrl: 'https://wiki.geloefogo.com/images/f/fc/Belmore_de_Cantoforte.png' },

    // Terras Fluviais (Tully)
    { id: 'frey', name: 'Casa Frey', seat: 'As Gêmeas', regionId: 'tully', x: 278, y: 526 , crestUrl: 'https://wiki.geloefogo.com/images/4/48/Frey_das_G%C3%AAmeas.png' },
    { id: 'mallister', name: 'Casa Mallister', seat: 'Guardamar', regionId: 'tully', x: 244, y: 548 , crestUrl: 'https://wiki.geloefogo.com/images/7/7f/Mallister_de_Guardamar.png' },
    { id: 'blackwood', name: 'Casa Blackwood', seat: 'Solar de Corvarbor', regionId: 'tully', x: 264, y: 594 , crestUrl: 'https://wiki.geloefogo.com/images/8/84/Blackwood_do_Solar_de_Corvarbor.png' },
    { id: 'bracken', name: 'Casa Bracken', seat: 'Barreira de Pedra', regionId: 'tully', x: 298, y: 616 , crestUrl: 'https://wiki.geloefogo.com/images/8/8a/Bracken_de_Barreira_de_Pedra.png' },
    { id: 'whent', name: 'Casa Whent', seat: 'Harrenhal', regionId: 'tully', x: 332, y: 636 , crestUrl: 'https://wiki.geloefogo.com/images/f/f6/Whent_de_Harrenhall.png' },
    { id: 'vance', name: 'Casa Vance', seat: 'Descanso do Viajante', regionId: 'tully', x: 248, y: 632 , crestUrl: 'https://wiki.geloefogo.com/images/1/13/CVance_de_Atranta.png' },
    { id: 'piper', name: 'Casa Piper', seat: 'Donzela Rosa', regionId: 'tully', x: 266, y: 658 , crestUrl: 'https://wiki.geloefogo.com/images/e/e3/Piper_de_Donzelarosa.png' },
    { id: 'darry', name: 'Casa Darry', seat: 'Castelo Darry', regionId: 'tully', x: 342, y: 604 , crestUrl: 'https://wiki.geloefogo.com/images/4/40/Darry_de_Darry.png' },
    { id: 'mooton', name: 'Casa Mooton', seat: 'Lagoa da Donzela', regionId: 'tully', x: 368, y: 626 , crestUrl: 'https://wiki.geloefogo.com/images/8/8d/Mooton_de_Lagoa_da_Donzela.png' },

    // Ilhas de Ferro (Greyjoy)
    { id: 'harlaw', name: 'Casa Harlaw', seat: 'Dez Torres', regionId: 'greyjoy', x: 148, y: 546 , crestUrl: 'https://wiki.geloefogo.com/images/d/d9/Harlaw_de_Dez_Torres.png' },
    { id: 'goodbrother', name: 'Casa Goodbrother', seat: 'Chifre de Martelo', regionId: 'greyjoy', x: 112, y: 552 , crestUrl: 'https://wiki.geloefogo.com/images/3/3c/Goodbrother_de_Cornartelo.png' },
    { id: 'botley', name: 'Casa Botley', seat: 'Portolorde', regionId: 'greyjoy', x: 138, y: 572 , crestUrl: 'https://wiki.geloefogo.com/images/6/68/Botley_de_Fidalporto.png' },
    { id: 'blacktyde', name: 'Casa Blacktyde', seat: 'Maré Negra', regionId: 'greyjoy', x: 120, y: 574 , crestUrl: 'https://wiki.geloefogo.com/images/2/21/Blacktyde_de_Pretamare.png' },

    // Terras Ocidentais (Lannister)
    { id: 'banefort', name: 'Casa Banefort', seat: 'Forte do Terror', regionId: 'lannister', x: 178, y: 614 , crestUrl: 'https://wiki.geloefogo.com/images/9/92/Banefort_de_Forte_Desgra%C3%A7a.png' },
    { id: 'westerling', name: 'Casa Westerling', seat: 'O Penhasco', regionId: 'lannister', x: 152, y: 632 , crestUrl: 'https://wiki.geloefogo.com/images/7/70/Westerling_do_Despenhadeiro.png' },
    { id: 'marbrand', name: 'Casa Marbrand', seat: 'Marcacinza', regionId: 'lannister', x: 184, y: 644 , crestUrl: 'https://wiki.geloefogo.com/images/d/dc/Marbrand_de_Cinzamarca.png' },
    { id: 'lefford', name: 'Casa Lefford', seat: 'Dente Dourado', regionId: 'lannister', x: 222, y: 648 , crestUrl: 'https://wiki.geloefogo.com/images/a/af/Lefford_do_Dente_Dourado.png' },
    { id: 'brax', name: 'Casa Brax', seat: 'Vale do Chifre', regionId: 'lannister', x: 230, y: 678 , crestUrl: 'https://wiki.geloefogo.com/images/8/8d/Brax_de_Valecorno.png' },
    { id: 'lydden', name: 'Casa Lydden', seat: 'Covil Profundo', regionId: 'lannister', x: 228, y: 716 , crestUrl: 'https://wiki.geloefogo.com/images/7/73/Lydenn_de_Covafunda.png' },
    { id: 'serrett', name: 'Casa Serrett', seat: 'Colina Prateada', regionId: 'lannister', x: 204, y: 742 , crestUrl: 'https://wiki.geloefogo.com/images/a/ad/Serrett_de_Colina_de_Prata.png' },
    { id: 'swyft', name: 'Casa Swyft', seat: 'Campomilho', regionId: 'lannister', x: 162, y: 748 , crestUrl: 'https://wiki.geloefogo.com/images/c/c3/Swyft_de_Milharal.png' },
    { id: 'crakehall', name: 'Casa Crakehall', seat: 'Crakehall', regionId: 'lannister', x: 128, y: 762 , crestUrl: 'https://wiki.geloefogo.com/images/f/f1/Crakehall_de_Pa%C3%A7o_de_Codorniz.png' },
    { id: 'clegane', name: 'Casa Clegane', seat: 'Torre Clegane', regionId: 'lannister', x: 148, y: 718 , crestUrl: 'https://wiki.geloefogo.com/images/7/7a/CClegane.png' },
    { id: 'plumm', name: 'Casa Plumm', seat: 'Colina Dourada', regionId: 'lannister', x: 238, y: 726 , crestUrl: 'https://wiki.geloefogo.com/images/thumb/b/b5/CPlumm.png/161px-CPlumm.png' },
    { id: 'reyne', name: 'Casa Reyne', seat: 'Castamere', regionId: 'lannister', x: 164, y: 656 , crestUrl: 'https://wiki.geloefogo.com/images/e/e5/Reyne_de_Castamere.png' },

    // Terras da Coroa (Targaryen)
    { id: 'dragonstone', name: 'Casa Targaryen de Pedra do Dragão', seat: 'Pedra do Dragão', regionId: 'targaryen', x: 480, y: 678, motto: 'Fogo e Sangue', description: 'Fortaleza ancestral da Casa Targaryen na ilha vulcânica da Baía da Água Negra, tradicionalmente governada pelo Príncipe de Pedra do Dragão, herdeiro aparente do Trono de Ferro. Erguida com arquitetura valiriana moldada a fogo de dragão, abriga o Monte Dragão, a Mesa Pintada e a guarnição leal à linhagem real sob o lema "Fogo e Sangue".', crestUrl: 'https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png' },
    { id: 'velaryon', name: 'Casa Velaryon', seat: 'Derivamarca', regionId: 'targaryen', x: 462, y: 684 , crestUrl: 'https://wiki.geloefogo.com/images/6/60/Velaryon_de_Derivamarca.gif' },
    { id: 'celtigar', name: 'Casa Celtigar', seat: 'Ilha da Garra', regionId: 'targaryen', x: 504, y: 650 , crestUrl: 'https://wiki.geloefogo.com/images/5/51/Celtigar_da_Ilha_da_Garra.gif' },
    { id: 'rosby', name: 'Casa Rosby', seat: 'Rosby', regionId: 'targaryen', x: 406, y: 684 , crestUrl: 'https://wiki.geloefogo.com/images/7/79/Rosby.gif' },
    { id: 'stokeworth', name: 'Casa Stokeworth', seat: 'Stokeworth', regionId: 'targaryen', x: 388, y: 672 , crestUrl: 'https://wiki.geloefogo.com/images/e/eb/Stokeworth.gif' },
    { id: 'massey', name: 'Casa Massey', seat: 'Dançapedra', regionId: 'targaryen', x: 468, y: 726 , crestUrl: 'https://wiki.geloefogo.com/images/7/7a/Massey.gif' },
    { id: 'rykker', name: 'Casa Rykker', seat: 'Valdocaso', regionId: 'targaryen', x: 416, y: 662 , crestUrl: 'https://wiki.geloefogo.com/images/d/d1/Rykker.gif' },
    { id: 'darklyn', name: 'Casa Darklyn', seat: 'Forte Pardo', regionId: 'targaryen', x: 434, y: 642 , crestUrl: 'https://wiki.geloefogo.com/images/4/4c/Darklyn_de_Valdocaso.gif' },

    // A Campina (Tyrell)
    { id: 'oakheart', name: 'Casa Oakheart', seat: 'Velho Carvalho', regionId: 'tyrell', x: 138, y: 804 , crestUrl: 'https://wiki.geloefogo.com/images/b/b7/Oakheart_de_Carvalho_Velho.png' },
    { id: 'rowan', name: 'Casa Rowan', seat: 'Bosque Dourado', regionId: 'tyrell', x: 204, y: 814 , crestUrl: 'https://wiki.geloefogo.com/images/c/c1/Rowan_de_Bosque_Dourado.png' },
    { id: 'crane', name: 'Casa Crane', seat: 'Lago Vermelho', regionId: 'tyrell', x: 174, y: 792 , crestUrl: 'https://wiki.geloefogo.com/images/a/ab/Crane_do_Lago_Vermelho.png' },
    { id: 'caswell', name: 'Casa Caswell', seat: 'Ponteamarga', regionId: 'tyrell', x: 288, y: 798 , crestUrl: 'https://wiki.geloefogo.com/images/3/37/Caswell_de_Ponteamarga.png' },
    { id: 'fossoway', name: 'Casa Fossoway', seat: 'Salão de Cidra', regionId: 'tyrell', x: 256, y: 846 , crestUrl: 'https://wiki.geloefogo.com/images/9/9e/Fossoway_do_Solar_de_Cidea.png' },
    { id: 'florent', name: 'Casa Florent', seat: 'Fortaleza de Águas Claras', regionId: 'tyrell', x: 158, y: 896 , crestUrl: 'https://wiki.geloefogo.com/images/6/6a/Florent_da_Fortaleza_das_%C3%81guas_Claras.png' },
    { id: 'tarly', name: 'Casa Tarly', seat: 'Monte Chifre', regionId: 'tyrell', x: 236, y: 904 , crestUrl: 'https://wiki.geloefogo.com/images/5/5c/Tarly_de_Monte_Chifre.png' },
    { id: 'hightower', name: 'Casa Hightower', seat: 'Vilavelha', regionId: 'tyrell', x: 132, y: 944 , crestUrl: 'https://wiki.geloefogo.com/images/6/66/Hightower_de_Torralta.png' },
    { id: 'redwyne', name: 'Casa Redwyne', seat: 'A Árvore', regionId: 'tyrell', x: 78, y: 1014 , crestUrl: 'https://wiki.geloefogo.com/images/4/46/Redwyne_da_%C3%81rvore.png' },
    { id: 'peake', name: 'Casa Peake', seat: 'Pontestrelada', regionId: 'tyrell', x: 288, y: 882 , crestUrl: 'https://wiki.geloefogo.com/images/5/5a/Peake_de_Starpike.png' },

    // Terras da Tempestade (Baratheon)
    { id: 'summerhall', name: 'Casa Targaryen de Solarestival', seat: 'Solarestival', regionId: 'baratheon', x: 396, y: 842, motto: 'Fogo e Sangue', description: 'Palácio real de veraneio da Casa Targaryen situado nas Marcas das Terras da Tempestade, erguido pelo Rei Daeron II próximo às fronteiras da Campina e de Dorne. Concedido a príncipes e membros da família real como domínio próprio, serve de residência principesca e centro de corte longe das intrigas de Porto Real sob o lema "Fogo e Sangue".', crestUrl: 'https://wiki.geloefogo.com/images/0/0f/Casa_Targaryen_de_Porto_Real.png' },
    { id: 'tarth', name: 'Casa Tarth', seat: 'Solar do Entardecer', regionId: 'baratheon', x: 512, y: 818 , crestUrl: 'https://wiki.geloefogo.com/images/4/4b/Tarth_de_Solar_do_Entardecer.png' },
    { id: 'connington', name: 'Casa Connington', seat: 'Poleiro do Grifo', regionId: 'baratheon', x: 438, y: 866 , crestUrl: 'https://wiki.geloefogo.com/images/7/75/Connington_de_Poleiro_do_Grifo.png' },
    { id: 'swann', name: 'Casa Swann', seat: 'Pedrelmo', regionId: 'baratheon', x: 422, y: 904 , crestUrl: 'https://wiki.geloefogo.com/images/5/57/Swann_de_Pedrelmo.png' },
    { id: 'dondarrion', name: 'Casa Dondarrion', seat: 'Portonegro', regionId: 'baratheon', x: 356, y: 898 , crestUrl: 'https://wiki.geloefogo.com/images/c/c3/Dondarrion_de_Portonegro.png' },
    { id: 'caron', name: 'Casa Caron', seat: 'Nocticanção', regionId: 'baratheon', x: 318, y: 912 , crestUrl: 'https://wiki.geloefogo.com/images/c/c0/Caron_de_Nocticantiga.png' },
    { id: 'selmy', name: 'Casa Selmy', seat: 'Solar da Colheita', regionId: 'baratheon', x: 368, y: 864 , crestUrl: 'https://wiki.geloefogo.com/images/b/be/Selmy_de_Solar_de_Colheitas.png' },
    { id: 'estermont', name: 'Casa Estermont', seat: 'Pedraverde', regionId: 'baratheon', x: 508, y: 914 , crestUrl: 'https://wiki.geloefogo.com/images/2/24/Estermont_de_Pedraverde.png' },
    { id: 'penrose', name: 'Casa Penrose', seat: 'Pergaminhos', regionId: 'baratheon', x: 424, y: 806 , crestUrl: 'https://wiki.geloefogo.com/images/5/56/Penrose_de_Pergaminhos.png' },

    // Dorne (Martell)
    { id: 'yronwood', name: 'Casa Yronwood', seat: 'Yronwood', regionId: 'martell', x: 352, y: 966 , crestUrl: 'https://wiki.geloefogo.com/images/d/dc/Yronwood_de_Paloferro.png' },
    { id: 'dayne', name: 'Casa Dayne', seat: 'Tombastela', regionId: 'martell', x: 234, y: 992 , crestUrl: 'https://wiki.geloefogo.com/images/1/13/Dayne_de_Tombastela.png' },
    { id: 'fowler', name: 'Casa Fowler', seat: 'Tumbacéu', regionId: 'martell', x: 294, y: 974 , crestUrl: 'https://wiki.geloefogo.com/images/f/fa/Fowler_de_Alcanceleste.png' },
    { id: 'blackmont', name: 'Casa Blackmont', seat: 'Montenegro', regionId: 'martell', x: 242, y: 954 , crestUrl: 'https://wiki.geloefogo.com/images/e/ea/Blackmont_de_Monpreto.png' },
    { id: 'uller', name: 'Casa Uller', seat: 'Toca do Inferno', regionId: 'martell', x: 312, y: 1024 , crestUrl: 'https://wiki.geloefogo.com/images/5/5c/Uller_de_Toca_do_Inferno.png' },
    { id: 'qorgyle', name: 'Casa Qorgyle', seat: 'Arenito', regionId: 'martell', x: 266, y: 1030 , crestUrl: 'https://wiki.geloefogo.com/images/a/a7/Qorgyle_de_Arenito.png' },
    { id: 'jordayne', name: 'Casa Jordayne', seat: 'O Tor', regionId: 'martell', x: 426, y: 982 , crestUrl: 'https://wiki.geloefogo.com/images/4/42/Jordayne_de_Tor.png' },
    { id: 'allyrion', name: 'Casa Allyrion', seat: 'Graçadivina', regionId: 'martell', x: 432, y: 1014 , crestUrl: 'https://wiki.geloefogo.com/images/a/a6/Allyrion.png' },
    { id: 'toland', name: 'Casa Toland', seat: 'Colina Fantasma', regionId: 'martell', x: 492, y: 974 , crestUrl: 'https://wiki.geloefogo.com/images/7/74/Toland_de_Montesp%C3%ADrito.png' },

    // Essos — As Cidades Livres
    { id: 'blackfyre', name: 'Casa Blackfyre', seat: 'Tyrosh', regionId: 'free-cities', x: 706, y: 818 , crestUrl: 'https://wiki.geloefogo.com/images/f/fe/Casa_Blackfyre_de_Porto_Real.png' },
  ],

  cities: [
    { name: 'Castelo Negro', x: 342, y: 112, major: true },
    { name: 'Winterfell', x: 295, y: 274, major: true },
    { name: 'Porto Branco', x: 344, y: 386, major: true },
    { name: 'Fosso Cailin', x: 298, y: 428, major: false },
    { name: 'As Gêmeas', x: 278, y: 526, major: false },
    { name: 'Pyke', x: 138, y: 572, major: true },
    { name: 'Ninho da Águia', x: 412, y: 562, major: true },
    { name: 'Vila Gaivota', x: 472, y: 614, major: true },
    { name: 'Correrrio', x: 264, y: 620, major: true },
    { name: 'Harrenhal', x: 332, y: 636, major: false },
    { name: 'Rochedo Casterly', x: 134, y: 682, major: true },
    { name: 'Lannisporto', x: 140, y: 696, major: true },
    { name: 'Porto Real', x: 396, y: 716, major: true },
    { name: 'Pedra do Dragão', x: 480, y: 678, major: true },
    { name: 'Jardim de Cima', x: 204, y: 868, major: true },
    { name: 'Vilavelha', x: 132, y: 944, major: true },
    { name: 'Ponta Tempestade', x: 468, y: 838, major: true },
    { name: 'Lançassolar', x: 516, y: 992, major: true },
  ],

  roads: [
    {
      name: 'Estrada do Rei',
      path: 'M 342 112 Q 332 195 295 274 Q 296 355 298 428 Q 302 480 312 528 Q 335 588 355 636 Q 382 678 396 716 Q 438 776 468 838',
    },
    {
      name: 'Estrada do Ouro',
      path: 'M 140 696 Q 210 698 282 712 Q 345 718 396 716',
    },
    {
      name: 'Estrada das Rosas',
      path: 'M 396 716 Q 348 762 288 798 Q 242 834 204 868 Q 168 908 132 944',
    },
    {
      name: 'Estrada do Rio',
      path: 'M 140 696 Q 202 652 264 620 Q 308 614 352 608',
    },
    {
      name: 'Estrada do Oceano',
      path: 'M 140 696 Q 128 756 144 808 Q 168 848 204 868',
    },
    {
      name: 'Caminho dos Ossos',
      path: 'M 396 716 Q 378 812 356 898 Q 354 934 352 966',
    },
  ],
};
