window.WESTEROS_DATA = {
  viewBox: { width: 600, height: 1120 },

  beyondTheWall: {
    name: 'The Lands of Always Winter',
    labelPos: { x: 165, y: 60 },
    wallPath: 'M 250 112 Q 318 118 390 108',
    paths: [
      'M 75 0 L 425 0 L 415 35 L 395 55 L 385 88 L 390 108 Q 318 118 250 112 L 228 95 L 205 102 L 175 88 L 135 95 L 95 72 L 70 32 Z',
    ],
  },

  seas: [
    { name: 'Bay of Ice', x: 185, y: 138 },
    { name: 'Bay of Seals', x: 472, y: 165 },
    { name: 'Blazewater Bay', x: 96, y: 422 },
    { name: 'The Bite', x: 405, y: 446 },
    { name: 'Sunset Sea', x: 46, y: 690 },
    { name: 'The Narrow Sea', x: 538, y: 715 },
    { name: 'Blackwater Bay', x: 452, y: 706 },
    { name: 'Shipbreaker Bay', x: 520, y: 868 },
    { name: 'Sea of Dorne', x: 418, y: 954 },
    { name: 'The Summer Sea', x: 355, y: 1094 },
  ],

  greatHouses: [
    {
      id: 'stark',
      regionName: 'The North',
      regionPt: 'O Norte',
      houseName: 'House Stark',
      seat: 'Winterfell',
      motto: 'Winter Is Coming',
      color: '#a39276',
      stroke: '#5e523e',
      labelPos: { x: 278, y: 295 },
      paths: [
        // Mainland North
        'M 250 112 Q 318 118 390 108 L 412 128 L 408 158 L 435 178 L 480 185 L 495 215 L 478 242 L 455 248 L 460 282 L 435 305 L 445 335 L 428 365 L 445 382 L 425 398 L 388 395 L 368 415 L 352 435 L 325 445 L 315 478 L 302 505 L 252 508 L 235 488 L 195 475 L 155 482 L 105 478 L 88 462 L 108 442 L 145 442 L 175 428 L 195 405 L 170 398 L 138 408 L 102 398 L 82 372 L 92 342 L 75 318 L 95 292 L 128 292 L 125 258 L 148 232 L 138 205 L 158 192 L 195 202 L 218 178 L 222 145 Z',
        // Bear Island
        'M 178 152 L 196 148 L 204 162 L 190 174 L 174 166 Z',
        // Skagos
        'M 455 96 L 478 92 L 488 112 L 474 134 L 452 124 Z',
        // Skane
        'M 442 74 L 456 72 L 458 84 L 444 86 Z',
      ],
    },
    {
      id: 'arryn',
      regionName: 'The Vale of Arryn',
      regionPt: 'O Vale de Arryn',
      houseName: 'House Arryn',
      seat: 'The Eyrie',
      motto: 'As High as Honor',
      color: '#7698ad',
      stroke: '#3c5566',
      labelPos: { x: 432, y: 562 },
      paths: [
        // Vale mainland + Fingers
        'M 326 496 L 358 492 L 395 486 L 432 478 L 468 474 L 452 496 L 488 492 L 465 512 L 502 512 L 475 532 L 512 536 L 486 556 L 518 564 L 495 588 L 468 594 L 488 612 L 468 626 L 435 616 L 408 628 L 385 636 L 368 622 L 352 602 L 358 578 L 340 554 L 325 530 Z',
        // The Three Sisters
        'M 358 466 L 374 462 L 378 472 L 362 474 Z',
        'M 384 462 L 402 460 L 404 470 L 386 472 Z',
      ],
    },
    {
      id: 'tully',
      regionName: 'The Riverlands',
      regionPt: 'As Terras Fluviais',
      houseName: 'House Tully',
      seat: 'Riverrun',
      motto: 'Family, Duty, Honor',
      color: '#6b6d8a',
      stroke: '#3b3d54',
      labelPos: { x: 292, y: 602 },
      paths: [
        'M 252 508 L 302 505 L 326 496 L 325 530 L 340 554 L 358 578 L 352 602 L 368 622 L 385 636 L 365 654 L 345 674 L 315 688 L 285 692 L 265 675 L 252 652 L 235 642 L 222 618 L 210 594 L 228 572 L 224 548 L 240 526 Z',
      ],
    },
    {
      id: 'greyjoy',
      regionName: 'The Iron Islands',
      regionPt: 'As Ilhas de Ferro',
      houseName: 'House Greyjoy',
      seat: 'Pyke',
      motto: 'We Do Not Sow',
      color: '#6e6a63',
      stroke: '#36332e',
      labelPos: { x: 132, y: 562 },
      paths: [
        // Great Wyk
        'M 102 544 L 122 538 L 130 554 L 112 564 L 98 556 Z',
        // Harlaw
        'M 136 540 L 154 536 L 160 552 L 144 558 Z',
        // Pyke
        'M 128 566 L 144 564 L 148 576 L 132 580 Z',
        // Orkmont
        'M 114 570 L 124 568 L 126 578 L 114 580 Z',
      ],
    },
    {
      id: 'lannister',
      regionName: 'The Westerlands',
      regionPt: 'As Terras Ocidentais',
      houseName: 'House Lannister',
      seat: 'Casterly Rock',
      motto: 'Hear Me Roar!',
      color: '#d4b44a',
      stroke: '#7a631b',
      labelPos: { x: 175, y: 695 },
      paths: [
        // Mainland Westerlands
        'M 178 598 L 210 594 L 222 618 L 235 642 L 252 652 L 265 675 L 260 704 L 242 728 L 228 756 L 205 772 L 175 782 L 142 786 L 118 776 L 106 752 L 102 722 L 116 694 L 104 668 L 116 646 L 138 632 L 152 612 Z',
        // Fair Isle
        'M 116 624 L 128 620 L 130 638 L 118 642 Z',
      ],
    },
    {
      id: 'targaryen',
      regionName: 'The Crownlands',
      regionPt: 'As Terras da Coroa',
      houseName: 'House Targaryen',
      seat: "King's Landing",
      motto: 'Fire and Blood',
      color: '#b53838',
      stroke: '#631919',
      labelPos: { x: 400, y: 698 },
      paths: [
        // Mainland Crownlands + Crackclaw Point + Massey's Hook
        'M 385 636 L 408 628 L 435 616 L 468 626 L 495 622 L 492 642 L 462 654 L 438 666 L 422 686 L 418 708 L 442 714 L 478 704 L 486 722 L 462 738 L 476 756 L 456 772 L 425 768 L 385 762 L 352 752 L 342 722 L 345 674 L 365 654 Z',
        // Dragonstone
        'M 472 674 L 488 670 L 492 684 L 476 688 Z',
        // Claw Isle
        'M 498 646 L 510 644 L 512 654 L 500 656 Z',
      ],
    },
    {
      id: 'tyrell',
      regionName: 'The Reach',
      regionPt: 'A Campina',
      houseName: 'House Tyrell',
      seat: 'Highgarden',
      motto: 'Growing Strong',
      color: '#5fa154',
      stroke: '#2d5726',
      labelPos: { x: 235, y: 848 },
      paths: [
        // Mainland Reach
        'M 142 786 L 175 782 L 205 772 L 228 756 L 242 728 L 260 704 L 265 675 L 285 692 L 315 688 L 345 674 L 342 722 L 352 752 L 355 788 L 342 824 L 332 862 L 318 898 L 285 918 L 248 928 L 212 945 L 185 968 L 165 985 L 135 988 L 106 972 L 92 945 L 96 912 L 108 886 L 128 866 L 122 838 L 108 815 L 118 776 Z',
        // The Arbor
        'M 64 1002 L 88 996 L 98 1018 L 80 1034 L 58 1022 Z',
        // Shield Islands
        'M 86 842 L 98 840 L 100 850 L 88 852 Z',
      ],
    },
    {
      id: 'baratheon',
      regionName: 'The Stormlands',
      regionPt: 'As Terras da Tempestade',
      houseName: 'House Baratheon',
      seat: "Storm's End",
      motto: 'Ours Is the Fury',
      color: '#c9a648',
      stroke: '#6e581e',
      labelPos: { x: 422, y: 842 },
      paths: [
        // Mainland Stormlands
        'M 352 752 L 385 762 L 425 768 L 456 772 L 476 792 L 468 818 L 486 838 L 502 862 L 486 888 L 495 908 L 468 922 L 432 918 L 395 928 L 352 932 L 318 898 L 332 862 L 342 824 L 355 788 Z',
        // Tarth
        'M 502 802 L 522 798 L 528 824 L 512 838 L 498 824 Z',
        // Estermont
        'M 498 906 L 514 904 L 518 920 L 502 924 Z',
      ],
    },
    {
      id: 'martell',
      regionName: 'Dorne',
      regionPt: 'Dorne',
      houseName: 'House Martell',
      seat: 'Sunspear',
      motto: 'Unbowed, Unbent, Unbroken',
      color: '#d97a36',
      stroke: '#783c12',
      labelPos: { x: 345, y: 1008 },
      paths: [
        // Mainland Dorne
        'M 212 945 L 248 928 L 285 918 L 318 898 L 352 932 L 368 962 L 408 972 L 455 968 L 495 958 L 522 965 L 535 985 L 522 1012 L 492 1034 L 448 1046 L 392 1044 L 348 1054 L 295 1052 L 248 1058 L 205 1048 L 188 1024 L 185 968 Z',
      ],
    },
  ],

  vassalHouses: [
    // The North (Stark)
    { id: 'umber', name: 'House Umber', seat: 'Last Hearth', regionId: 'stark', x: 378, y: 174 },
    { id: 'karstark', name: 'House Karstark', seat: 'Karhold', regionId: 'stark', x: 454, y: 204 },
    { id: 'bolton', name: 'House Bolton', seat: 'The Dreadfort', regionId: 'stark', x: 386, y: 256 },
    { id: 'mormont', name: 'House Mormont', seat: 'Bear Island', regionId: 'stark', x: 188, y: 162 },
    { id: 'glover', name: 'House Glover', seat: 'Deepwood Motte', regionId: 'stark', x: 212, y: 222 },
    { id: 'tallhart', name: 'House Tallhart', seat: "Torrhen's Square", regionId: 'stark', x: 222, y: 312 },
    { id: 'cerwyn', name: 'House Cerwyn', seat: 'Castle Cerwyn', regionId: 'stark', x: 292, y: 325 },
    { id: 'hornwood', name: 'House Hornwood', seat: 'Hornwood', regionId: 'stark', x: 368, y: 316 },
    { id: 'manderly', name: 'House Manderly', seat: 'White Harbor', regionId: 'stark', x: 342, y: 388 },
    { id: 'dustin', name: 'House Dustin', seat: 'Barrowton', regionId: 'stark', x: 218, y: 368 },
    { id: 'ryswell', name: 'House Ryswell', seat: 'The Rills', regionId: 'stark', x: 148, y: 356 },
    { id: 'flint', name: 'House Flint', seat: "Flint's Finger", regionId: 'stark', x: 146, y: 462 },
    { id: 'reed', name: 'House Reed', seat: 'Greywater Watch', regionId: 'stark', x: 274, y: 446 },

    // The Vale (Arryn)
    { id: 'royce', name: 'House Royce', seat: 'Runestone', regionId: 'arryn', x: 478, y: 584 },
    { id: 'corbray', name: 'House Corbray', seat: "Heart's Home", regionId: 'arryn', x: 422, y: 536 },
    { id: 'baelish', name: 'House Baelish', seat: 'The Fingers', regionId: 'arryn', x: 448, y: 492 },
    { id: 'hunter', name: 'House Hunter', seat: 'Longbow Hall', regionId: 'arryn', x: 464, y: 546 },
    { id: 'waynwood', name: 'House Waynwood', seat: 'Ironoaks', regionId: 'arryn', x: 434, y: 598 },
    { id: 'redfort', name: 'House Redfort', seat: 'Redfort', regionId: 'arryn', x: 392, y: 586 },
    { id: 'grafton', name: 'House Grafton', seat: 'Gulltown', regionId: 'arryn', x: 472, y: 614 },
    { id: 'belmore', name: 'House Belmore', seat: 'Strongsong', regionId: 'arryn', x: 374, y: 534 },

    // The Riverlands (Tully)
    { id: 'frey', name: 'House Frey', seat: 'The Twins', regionId: 'tully', x: 278, y: 526 },
    { id: 'mallister', name: 'House Mallister', seat: 'Seagard', regionId: 'tully', x: 244, y: 548 },
    { id: 'blackwood', name: 'House Blackwood', seat: 'Raventree Hall', regionId: 'tully', x: 264, y: 594 },
    { id: 'bracken', name: 'House Bracken', seat: 'Stone Hedge', regionId: 'tully', x: 298, y: 616 },
    { id: 'whent', name: 'House Whent', seat: 'Harrenhal', regionId: 'tully', x: 332, y: 636 },
    { id: 'vance', name: 'House Vance', seat: "Wayfarer's Rest", regionId: 'tully', x: 248, y: 632 },
    { id: 'piper', name: 'House Piper', seat: 'Pinkmaiden', regionId: 'tully', x: 266, y: 658 },
    { id: 'darry', name: 'House Darry', seat: 'Castle Darry', regionId: 'tully', x: 342, y: 604 },
    { id: 'mooton', name: 'House Mooton', seat: 'Maidenpool', regionId: 'tully', x: 368, y: 626 },

    // The Iron Islands (Greyjoy)
    { id: 'harlaw', name: 'House Harlaw', seat: 'Ten Towers', regionId: 'greyjoy', x: 148, y: 546 },
    { id: 'goodbrother', name: 'House Goodbrother', seat: 'Hammerhorn', regionId: 'greyjoy', x: 112, y: 552 },
    { id: 'botley', name: 'House Botley', seat: 'Lordsport', regionId: 'greyjoy', x: 138, y: 572 },
    { id: 'blacktyde', name: 'House Blacktyde', seat: 'Blacktyde', regionId: 'greyjoy', x: 120, y: 574 },

    // The Westerlands (Lannister)
    { id: 'banefort', name: 'House Banefort', seat: 'The Banefort', regionId: 'lannister', x: 178, y: 614 },
    { id: 'westerling', name: 'House Westerling', seat: 'The Crag', regionId: 'lannister', x: 152, y: 632 },
    { id: 'marbrand', name: 'House Marbrand', seat: 'Ashemark', regionId: 'lannister', x: 184, y: 644 },
    { id: 'lefford', name: 'House Lefford', seat: 'Golden Tooth', regionId: 'lannister', x: 222, y: 648 },
    { id: 'brax', name: 'House Brax', seat: 'Hornvale', regionId: 'lannister', x: 230, y: 678 },
    { id: 'lydden', name: 'House Lydden', seat: 'Deep Den', regionId: 'lannister', x: 228, y: 716 },
    { id: 'serrett', name: 'House Serrett', seat: 'Silverhill', regionId: 'lannister', x: 204, y: 742 },
    { id: 'swyft', name: 'House Swyft', seat: 'Cornfield', regionId: 'lannister', x: 162, y: 748 },
    { id: 'crakehall', name: 'House Crakehall', seat: 'Crakehall', regionId: 'lannister', x: 128, y: 762 },
    { id: 'clegane', name: 'House Clegane', seat: "Clegane's Keep", regionId: 'lannister', x: 148, y: 718 },

    // The Crownlands (Targaryen)
    { id: 'velaryon', name: 'House Velaryon', seat: 'Driftmark', regionId: 'targaryen', x: 462, y: 684 },
    { id: 'celtigar', name: 'House Celtigar', seat: 'Claw Isle', regionId: 'targaryen', x: 504, y: 650 },
    { id: 'rosby', name: 'House Rosby', seat: 'Rosby', regionId: 'targaryen', x: 406, y: 684 },
    { id: 'stokeworth', name: 'House Stokeworth', seat: 'Stokeworth', regionId: 'targaryen', x: 388, y: 672 },
    { id: 'massey', name: 'House Massey', seat: 'Stonedance', regionId: 'targaryen', x: 468, y: 726 },
    { id: 'rykker', name: 'House Rykker', seat: 'Duskendale', regionId: 'targaryen', x: 416, y: 662 },

    // The Reach (Tyrell)
    { id: 'oakheart', name: 'House Oakheart', seat: 'Old Oak', regionId: 'tyrell', x: 138, y: 804 },
    { id: 'rowan', name: 'House Rowan', seat: 'Goldengrove', regionId: 'tyrell', x: 204, y: 814 },
    { id: 'crane', name: 'House Crane', seat: 'Red Lake', regionId: 'tyrell', x: 174, y: 792 },
    { id: 'caswell', name: 'House Caswell', seat: 'Bitterbridge', regionId: 'tyrell', x: 288, y: 798 },
    { id: 'fossoway', name: 'House Fossoway', seat: 'Cider Hall', regionId: 'tyrell', x: 256, y: 846 },
    { id: 'florent', name: 'House Florent', seat: 'Brightwater Keep', regionId: 'tyrell', x: 158, y: 896 },
    { id: 'tarly', name: 'House Tarly', seat: 'Horn Hill', regionId: 'tyrell', x: 236, y: 904 },
    { id: 'hightower', name: 'House Hightower', seat: 'Oldtown', regionId: 'tyrell', x: 132, y: 944 },
    { id: 'redwyne', name: 'House Redwyne', seat: 'The Arbor', regionId: 'tyrell', x: 78, y: 1014 },

    // The Stormlands (Baratheon)
    { id: 'tarth', name: 'House Tarth', seat: 'Evenfall Hall', regionId: 'baratheon', x: 512, y: 818 },
    { id: 'connington', name: 'House Connington', seat: "Griffin's Roost", regionId: 'baratheon', x: 438, y: 866 },
    { id: 'swann', name: 'House Swann', seat: 'Stonehelm', regionId: 'baratheon', x: 422, y: 904 },
    { id: 'dondarrion', name: 'House Dondarrion', seat: 'Blackhaven', regionId: 'baratheon', x: 356, y: 898 },
    { id: 'caron', name: 'House Caron', seat: 'Nightsong', regionId: 'baratheon', x: 318, y: 912 },
    { id: 'selmy', name: 'House Selmy', seat: 'Harvest Hall', regionId: 'baratheon', x: 368, y: 864 },
    { id: 'estermont', name: 'House Estermont', seat: 'Greenstone', regionId: 'baratheon', x: 508, y: 914 },
    { id: 'penrose', name: 'House Penrose', seat: 'Parchments', regionId: 'baratheon', x: 424, y: 806 },

    // Dorne (Martell)
    { id: 'yronwood', name: 'House Yronwood', seat: 'Yronwood', regionId: 'martell', x: 352, y: 966 },
    { id: 'dayne', name: 'House Dayne', seat: 'Starfall', regionId: 'martell', x: 234, y: 992 },
    { id: 'fowler', name: 'House Fowler', seat: 'Skyreach', regionId: 'martell', x: 294, y: 974 },
    { id: 'blackmont', name: 'House Blackmont', seat: 'Blackmont', regionId: 'martell', x: 242, y: 954 },
    { id: 'uller', name: 'House Uller', seat: 'Hellholt', regionId: 'martell', x: 312, y: 1024 },
    { id: 'qorgyle', name: 'House Qorgyle', seat: 'Sandstone', regionId: 'martell', x: 266, y: 1030 },
    { id: 'jordayne', name: 'House Jordayne', seat: 'The Tor', regionId: 'martell', x: 426, y: 982 },
    { id: 'allyrion', name: 'House Allyrion', seat: 'Godsgrace', regionId: 'martell', x: 432, y: 1014 },
    { id: 'toland', name: 'House Toland', seat: 'Ghost Hill', regionId: 'martell', x: 492, y: 974 },
  ],

  cities: [
    { name: 'Castle Black', x: 342, y: 112, major: true },
    { name: 'Winterfell', x: 295, y: 274, major: true },
    { name: 'White Harbor', x: 344, y: 386, major: true },
    { name: 'Moat Cailin', x: 298, y: 428, major: false },
    { name: 'The Twins', x: 278, y: 526, major: false },
    { name: 'Pyke', x: 138, y: 572, major: true },
    { name: 'The Eyrie', x: 412, y: 562, major: true },
    { name: 'Gulltown', x: 472, y: 614, major: true },
    { name: 'Riverrun', x: 264, y: 620, major: true },
    { name: 'Harrenhal', x: 332, y: 636, major: false },
    { name: 'Casterly Rock', x: 134, y: 682, major: true },
    { name: 'Lannisport', x: 140, y: 696, major: true },
    { name: "King's Landing", x: 396, y: 716, major: true },
    { name: 'Dragonstone', x: 480, y: 678, major: true },
    { name: 'Highgarden', x: 204, y: 868, major: true },
    { name: 'Oldtown', x: 132, y: 944, major: true },
    { name: "Storm's End", x: 468, y: 838, major: true },
    { name: 'Sunspear', x: 516, y: 992, major: true },
  ],

  roads: [
    {
      name: 'Kingsroad',
      path: 'M 342 112 Q 332 195 295 274 Q 296 355 298 428 Q 302 480 312 528 Q 335 588 355 636 Q 382 678 396 716 Q 438 776 468 838',
    },
    {
      name: 'Goldroad',
      path: 'M 140 696 Q 210 698 282 712 Q 345 718 396 716',
    },
    {
      name: 'Roseroad',
      path: 'M 396 716 Q 348 762 288 798 Q 242 834 204 868 Q 168 908 132 944',
    },
    {
      name: 'River Road',
      path: 'M 140 696 Q 202 652 264 620 Q 308 614 352 608',
    },
    {
      name: 'Ocean Road',
      path: 'M 140 696 Q 128 756 144 808 Q 168 848 204 868',
    },
    {
      name: 'Boneway',
      path: 'M 396 716 Q 378 812 356 898 Q 354 934 352 966',
    },
  ],
};
