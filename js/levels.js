// Museum floor plans (grid: 20 x 12, tile size: 48px -> 960 x 576 canvas)
// '#' = architectural wall
// 'P' = marble column/pillar (solid cover)
// '.' = classic marble lobby/hall floor
// ',' = velvet crimson carpet corridor
// ':' = warm gallery hardwood exhibit floor
// 'v' = reinforced slate vault floor
window.MUSEUM_LEVELS = [
  {
    name: "Wing 1: The Atrium",
    parTime: 28,
    smokeCharges: 2,
    rooms: [
      { label: "WEST HALL", x: 2.5, y: 5.5 },
      { label: "GRAND ATRIUM", x: 10, y: 5.5 },
      { label: "EAST GALLERY", x: 17.5, y: 5.5 },
    ],
    map: [
      "####################",
      "#::::#,,,,,,,,#::::#",
      "#::::#,,P..P,,#::::#",
      "#::::..,,,,,,..::::#",
      "#::::#,,,,,,,,#::::#",
      "#,,,,#...PP...#,,,,#",
      "#,,,,#...PP...#,,,,#",
      "#::::#,,,,,,,,#::::#",
      "#::::..,,,,,,..::::#",
      "#::::#,,P..P,,#::::#",
      "#::::#,,,,,,,,#::::#",
      "####################",
    ],
    spawn: { x: 2.0, y: 10.2 },
    exit: { x: 18.0, y: 1.8 },
    artifacts: [
      { x: 10, y: 1.5, name: "Golden Scarab", color: "#ffd166", kind: "diamond" },
      { x: 10, y: 10.5, name: "Jade Crown", color: "#4de3b2", kind: "crown" },
      { x: 17.5, y: 5.5, name: "Ruby Vase", color: "#ff6b81", kind: "vase" },
    ],
    guards: [
      {
        speed: 90,
        visionRange: 170,
        visionAngle: Math.PI / 3.4,
        waypoints: [
          { x: 6.5, y: 1.5 },
          { x: 13.5, y: 1.5 },
          { x: 13.5, y: 4.5 },
          { x: 6.5, y: 4.5 },
        ],
      },
      {
        speed: 88,
        visionRange: 170,
        visionAngle: Math.PI / 3.4,
        waypoints: [
          { x: 13.5, y: 10.5 },
          { x: 6.5, y: 10.5 },
          { x: 6.5, y: 7.5 },
          { x: 13.5, y: 7.5 },
        ],
      },
    ],
    lasers: [],
    switches: [],
  },
  {
    name: "Wing 2: The Laser Gallery",
    parTime: 38,
    smokeCharges: 2,
    rooms: [
      { label: "PORTRAIT WING", x: 3, y: 2.5 },
      { label: "LASER HALL", x: 10, y: 5.5 },
      { label: "RELIC ARCHIVE", x: 17.2, y: 9.0 },
    ],
    map: [
      "####################",
      "#::::#,,,,,,,,#::::#",
      "#:P::#,,####,,#::P:#",
      "#::::..,,##..,,::::#",
      "#,,###,,,,,,,,###,,#",
      "#,,,,,,,,,,,,,,,,,,#",
      "#,,###,,####,,###,,#",
      "#::::..,,##..,,::::#",
      "#:P::#,,::::,,#::P:#",
      "#::::#,,::::,,#::::#",
      "#,,,,,,,,,,,,,,,,,,#",
      "####################",
    ],
    spawn: { x: 1.5, y: 5.5 },
    exit: { x: 18.5, y: 5.5 },
    artifacts: [
      { x: 3.5, y: 1.5, name: "Sun Amulet", color: "#ffd166", kind: "crown" },
      { x: 10, y: 1.5, name: "Star Diamond", color: "#7bdff2", kind: "diamond" },
      { x: 17.5, y: 9.5, name: "Imperial Egg", color: "#ff7aa2", kind: "vase" },
    ],
    switches: [
      { id: "s1", x: 10, y: 10.5 },
    ],
    lasers: [
      { x1: 6.5, y1: 4.1, x2: 6.5, y2: 5.9, period: 3.2, duty: 0.55, offset: 0 },
      { x1: 13.5, y1: 4.1, x2: 13.5, y2: 5.9, period: 0, duty: 1, offset: 0, switchId: "s1" },
      { x1: 10, y1: 1.0, x2: 10, y2: 1.9, period: 2.8, duty: 0.5, offset: 1.2 },
    ],
    guards: [
      {
        speed: 98,
        visionRange: 175,
        visionAngle: Math.PI / 3.3,
        waypoints: [
          { x: 7.0, y: 4.5 },
          { x: 13.0, y: 4.5 },
          { x: 13.0, y: 5.5 },
          { x: 7.0, y: 5.5 },
        ],
      },
      {
        speed: 95,
        visionRange: 172,
        visionAngle: Math.PI / 3.3,
        waypoints: [
          { x: 18.5, y: 1.5 },
          { x: 15.0, y: 1.5 },
          { x: 15.0, y: 10.5 },
          { x: 18.5, y: 10.5 },
        ],
      },
      {
        speed: 86,
        visionRange: 160,
        visionAngle: Math.PI / 3.6,
        waypoints: [
          { x: 1.5, y: 10.5 },
          { x: 5.5, y: 10.5 },
          { x: 5.5, y: 7.5 },
          { x: 1.5, y: 7.5 },
        ],
      },
    ],
  },
  {
    name: "Wing 3: The Grand Vault",
    parTime: 46,
    smokeCharges: 3,
    rooms: [
      { label: "WEST CORRIDOR", x: 3.0, y: 5.5 },
      { label: "THE VAULT", x: 10.0, y: 4.8 },
      { label: "EAST CORRIDOR", x: 17.0, y: 5.5 },
    ],
    map: [
      "####################",
      "#:::::#,,,,,,#:::::#",
      "#:PPP:#vvvvvv#:PPP:#",
      "#:::::##v,,v##:::::#",
      "#,,,,##vv,,vv##,,,,#",
      "#,,,,,,vv,,vv,,,,,,#",
      "#::P::#vv,,vv#::P::#",
      "#::P::.,,,,,,.:P:::#",
      "#,,,,,,######,,,,,,#",
      "#::P::,,,,,,,,::P::#",
      "#,,,,,,,,,,,,,,,,,,#",
      "####################",
    ],
    spawn: { x: 1.5, y: 10.5 },
    exit: { x: 18.5, y: 10.5 },
    artifacts: [
      { x: 10, y: 5.2, name: "Mona's Cipher", color: "#ffd166", kind: "crown" },
      { x: 2.5, y: 1.5, name: "Sapphire Orb", color: "#70a1ff", kind: "diamond" },
      { x: 17.5, y: 1.5, name: "Ming Relic", color: "#ff7f50", kind: "vase" },
      { x: 10, y: 10.5, name: "Emerald Key", color: "#38d39f", kind: "diamond" },
    ],
    switches: [
      { id: "vault", x: 10, y: 7.5 },
    ],
    lasers: [
      { x1: 8.1, y1: 7.5, x2: 11.9, y2: 7.5, period: 3.0, duty: 0.45, offset: 0 },
      { x1: 9.0, y1: 6.1, x2: 11.0, y2: 6.1, period: 0, duty: 1, offset: 0, switchId: "vault" },
      { x1: 6.5, y1: 1.0, x2: 6.5, y2: 2.0, period: 3.4, duty: 0.5, offset: 0.6 },
      { x1: 13.5, y1: 1.0, x2: 13.5, y2: 2.0, period: 3.4, duty: 0.5, offset: 2.0 },
    ],
    guards: [
      {
        speed: 102,
        visionRange: 178,
        visionAngle: Math.PI / 3.2,
        waypoints: [
          { x: 5.5, y: 5.2 },
          { x: 5.5, y: 1.5 },
          { x: 8.5, y: 1.5 },
          { x: 8.5, y: 2.5 },
        ],
      },
      {
        speed: 102,
        visionRange: 178,
        visionAngle: Math.PI / 3.2,
        waypoints: [
          { x: 14.5, y: 5.2 },
          { x: 14.5, y: 1.5 },
          { x: 11.5, y: 1.5 },
          { x: 11.5, y: 2.5 },
        ],
      },
      {
        speed: 98,
        visionRange: 172,
        visionAngle: Math.PI / 3.3,
        waypoints: [
          { x: 1.5, y: 8.5 },
          { x: 6.5, y: 8.5 },
          { x: 6.5, y: 10.5 },
          { x: 1.5, y: 10.5 },
        ],
      },
      {
        speed: 98,
        visionRange: 172,
        visionAngle: Math.PI / 3.3,
        waypoints: [
          { x: 18.5, y: 8.5 },
          { x: 13.5, y: 8.5 },
          { x: 13.5, y: 10.5 },
          { x: 18.5, y: 10.5 },
        ],
      },
    ],
  },
];
