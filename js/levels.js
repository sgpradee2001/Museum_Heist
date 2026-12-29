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
    guided: true,
    parTime: 34,
    timeLimit: 90,
    smokeCharges: 2,
    dashCharges: 3,
    chimeUses: 2,
    hints: [
      { x: 2.8, y: 9.2, text: "WASD / ↑↓←→ Move" },
      { x: 8.5, y: 9.5, text: "Cover behind pillars" },
      { x: 10.0, y: 5.5, text: "[C] Sneak · [Space] Smoke" },
      { x: 17.5, y: 3.1, text: "EXIT unlocks at 3/3" },
    ],
    rooms: [
      { label: "WEST HALL", x: 2.5, y: 5.5 },
      { label: "GRAND ATRIUM", x: 10, y: 5.5 },
      { label: "EAST GALLERY", x: 17.5, y: 5.5 },
    ],
    signs: [
      { x: 4.5, y: 8.5, text: "ATRIUM →" },
      { x: 15.2, y: 3.5, text: "EXIT →" },
      { x: 15.2, y: 8.5, text: "RUBY VASE ↑" },
    ],
    beacons: [
      { x: 5.5, y: 1.0 },
      { x: 14.5, y: 1.0 },
      { x: 10.0, y: 4.0 },
      { x: 14.5, y: 7.0 },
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
        // Creative outer-to-inner north sweep around marble pillars
        role: "captain",
        patrolMode: "loop",
        speed: 78,
        visionRange: 156,
        visionAngle: Math.PI / 3.5,
        scanAmount: 0.72,
        waypoints: [
          { x: 6.5, y: 1.5, pause: 0.55 },
          { x: 13.5, y: 1.5, pause: 0.55 },
          { x: 13.5, y: 3.5 },
          { x: 10.0, y: 3.5, pause: 0.65, scan: true },
          { x: 6.5, y: 3.5 },
        ],
      },
      {
        // Creative south figure-8 / zig-zag weaving between pillars
        role: "patrol",
        patrolMode: "loop",
        speed: 76,
        visionRange: 152,
        visionAngle: Math.PI / 3.6,
        scanAmount: 0.55,
        waypoints: [
          { x: 6.5, y: 10.5 },
          { x: 13.5, y: 10.5, pause: 0.45 },
          { x: 13.5, y: 8.5 },
          { x: 10.0, y: 8.5, pause: 0.5, scan: true },
          { x: 6.5, y: 8.5 },
          { x: 6.5, y: 7.5 },
          { x: 13.5, y: 7.5 },
          { x: 13.5, y: 8.5 },
          { x: 10.0, y: 8.5 },
          { x: 6.5, y: 8.5 },
        ],
      },
      {
        // East Gallery Sentry pacing north-south past the Ruby Vase
        role: "sentry",
        patrolMode: "pingpong",
        speed: 70,
        visionRange: 148,
        visionAngle: Math.PI / 3.7,
        scanAmount: 0.85,
        waypoints: [
          { x: 16.5, y: 3.5, pause: 0.9, scan: true },
          { x: 16.5, y: 8.5, pause: 0.9, scan: true },
        ],
      },
    ],
    lasers: [],
    switches: [
      { id: "reset1", x: 1.8, y: 5.5, type: "alarm", label: "CLR" },
    ],
    chimes: [
      { x: 12.5, y: 5.5 },
    ],
  },
  {
    name: "Wing 2: The Laser Gallery",
    subtitle: "Lasers Active · 4 Targets · Strict Resources",
    theme: "midnight",
    parTime: 46,
    timeLimit: 75,
    smokeCharges: 1,
    dashCharges: 2,
    chimeUses: 1,
    rooms: [
      { label: "PORTRAIT WING", x: 3, y: 2.5 },
      { label: "LASER HALL", x: 10, y: 5.5 },
      { label: "JEWEL VAULT", x: 17.2, y: 2.5 },
      { label: "RELIC ARCHIVE", x: 17.2, y: 9.0 },
    ],
    signs: [
      { x: 4.5, y: 5.5, text: "LASERS →" },
      { x: 10.0, y: 9.5, text: "KEY ↓" },
      { x: 15.8, y: 5.5, text: "EXIT →" },
      { x: 4.5, y: 8.5, text: "KEY 2 ↑" },
    ],
    beacons: [
      { x: 5.5, y: 1.0 },
      { x: 14.5, y: 1.0 },
      { x: 10.0, y: 4.0 },
      { x: 10.0, y: 7.0 },
      { x: 18.0, y: 4.0 },
    ],
    map: [
      "####################",
      "#vvvv#,,,,,,,,#vvvv#",
      "#vPvv#,,####,,#vvPv#",
      "#vvvv..,,##..,,vvvv#",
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
      { x: 17.5, y: 1.5, name: "Obsidian Chalice", color: "#b388ff", kind: "vase" },
    ],
    switches: [
      { id: "s1", x: 10, y: 10.5, type: "laser", label: "KEY 1" },
      { id: "s2", x: 3.5, y: 9.5, type: "laser", label: "KEY 2" },
      { id: "reset2", x: 1.5, y: 1.5, type: "alarm", label: "CLR" },
    ],
    chimes: [
      { x: 16.5, y: 3.5 },
      { x: 6.5, y: 7.5 },
    ],
    lasers: [
      // Timed pulsing entrance gate into the Laser Hall
      { x1: 6.5, y1: 4.1, x2: 6.5, y2: 5.9, period: 2.9, duty: 0.58, offset: 0 },
      // East corridor vault laser controlled by KEY 1 (south carpet switch)
      { x1: 13.5, y1: 4.1, x2: 13.5, y2: 5.9, period: 0, duty: 1, offset: 0, switchId: "s1" },
      // North diamond chamber timed laser
      { x1: 10, y1: 1.0, x2: 10, y2: 1.9, period: 2.6, duty: 0.52, offset: 1.1 },
      // North-west Sun Amulet laser controlled by KEY 2
      { x1: 5.0, y1: 3.0, x2: 5.0, y2: 4.0, period: 0, duty: 1, offset: 0, switchId: "s2" },
      // East wing timed security sweep laser
      { x1: 15.0, y1: 3.0, x2: 15.0, y2: 4.0, period: 3.0, duty: 0.5, offset: 0.7 },
    ],
    guards: [
      {
        // Fast Laser Hall Captain pacing between both laser barriers and scanning corridors
        role: "captain",
        patrolMode: "pingpong",
        speed: 106,
        visionRange: 184,
        visionAngle: Math.PI / 3.1,
        scanAmount: 0.95,
        waypoints: [
          { x: 7.2, y: 4.5, pause: 0.45, scan: true },
          { x: 10.0, y: 4.5 },
          { x: 12.8, y: 4.5, pause: 0.45, scan: true },
          { x: 12.8, y: 5.5 },
          { x: 7.2, y: 5.5 },
        ],
      },
      {
        // East Jewel Vault & Relic Archive patrol loop
        role: "patrol",
        patrolMode: "loop",
        speed: 102,
        visionRange: 178,
        visionAngle: Math.PI / 3.2,
        scanAmount: 0.7,
        waypoints: [
          { x: 18.5, y: 1.5, pause: 0.4, scan: true },
          { x: 15.5, y: 1.5 },
          { x: 15.5, y: 5.5, pause: 0.35 },
          { x: 15.5, y: 10.5 },
          { x: 18.5, y: 10.5, pause: 0.4, scan: true },
        ],
      },
      {
        // South Carpet Sentry guarding KEY 1 & lower corridor
        role: "sentry",
        patrolMode: "pingpong",
        speed: 98,
        visionRange: 176,
        visionAngle: Math.PI / 3.2,
        scanAmount: 0.85,
        waypoints: [
          { x: 1.5, y: 10.5, pause: 0.5, scan: true },
          { x: 6.5, y: 10.5 },
          { x: 13.5, y: 10.5, pause: 0.5, scan: true },
        ],
      },
      {
        // West Portrait Wing Inspector watching KEY 2 and the upper left room
        role: "patrol",
        patrolMode: "pingpong",
        speed: 94,
        visionRange: 170,
        visionAngle: Math.PI / 3.3,
        scanAmount: 0.75,
        waypoints: [
          { x: 1.5, y: 3.5, pause: 0.45, scan: true },
          { x: 4.5, y: 3.5 },
          { x: 4.5, y: 1.5, pause: 0.45, scan: true },
        ],
      },
    ],
  },
  {
    name: "Wing 3: The Royal Necklace Vault",
    subtitle: "Duo Heist · Strict Resources · Steal the Royal Necklace",
    theme: "vault",
    hasPartner: true,
    parTime: 54,
    timeLimit: 85,
    smokeCharges: 1,
    dashCharges: 2,
    chimeUses: 1,
    rooms: [
      { label: "WEST CORRIDOR", x: 3.0, y: 5.5 },
      { label: "NECKLACE VAULT", x: 10.0, y: 4.3 },
      { label: "EAST CORRIDOR", x: 17.0, y: 5.5 },
    ],
    signs: [
      { x: 4.2, y: 7.5, text: "NECKLACE →" },
      { x: 10.0, y: 9.5, text: "KEY ↑" },
      { x: 15.8, y: 10.5, text: "EXIT →" },
    ],
    beacons: [
      { x: 6.5, y: 1.0 },
      { x: 13.5, y: 1.0 },
      { x: 10.0, y: 8.8 },
      { x: 10.0, y: 3.2 },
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
      { x: 10, y: 5.2, name: "Royal Necklace", color: "#ffd97d", kind: "necklace" },
      { x: 2.5, y: 1.5, name: "Sapphire Brooch", color: "#70a1ff", kind: "diamond" },
      { x: 17.5, y: 1.5, name: "Ruby Tiara", color: "#ff6b81", kind: "crown" },
      { x: 10, y: 10.5, name: "Emerald Clasp", color: "#38d39f", kind: "diamond" },
    ],
    switches: [
      { id: "vault", x: 10, y: 7.5, type: "laser", label: "KEY" },
      { id: "reset3", x: 18.5, y: 7.5, type: "alarm", label: "CLR" },
    ],
    chimes: [
      { x: 4.5, y: 7.5 },
      { x: 16.5, y: 5.2 },
    ],
    lasers: [
      { x1: 8.1, y1: 7.5, x2: 11.9, y2: 7.5, period: 2.7, duty: 0.52, offset: 0 },
      { x1: 9.0, y1: 6.1, x2: 11.0, y2: 6.1, period: 0, duty: 1, offset: 0, switchId: "vault" },
      { x1: 6.5, y1: 1.0, x2: 6.5, y2: 2.0, period: 2.9, duty: 0.52, offset: 0.6 },
      { x1: 13.5, y1: 1.0, x2: 13.5, y2: 2.0, period: 2.9, duty: 0.52, offset: 1.8 },
      { x1: 1.0, y1: 9.0, x2: 2.9, y2: 9.0, period: 3.1, duty: 0.45, offset: 0.4 },
      { x1: 17.0, y1: 9.0, x2: 19.0, y2: 9.0, period: 3.1, duty: 0.45, offset: 1.5 },
    ],
    guards: [
      {
        // West Wing weaver (faster & sharper for Wing 3 finale)
        role: "patrol",
        patrolMode: "pingpong",
        speed: 106,
        visionRange: 182,
        visionAngle: Math.PI / 3.1,
        scanAmount: 0.78,
        waypoints: [
          { x: 5.5, y: 5.2, pause: 0.42, scan: true },
          { x: 1.5, y: 5.2 },
          { x: 1.5, y: 3.5 },
          { x: 4.5, y: 3.5 },
          { x: 4.5, y: 1.5, pause: 0.42, scan: true },
        ],
      },
      {
        // East Wing mirrored weaver
        role: "patrol",
        patrolMode: "pingpong",
        speed: 106,
        visionRange: 182,
        visionAngle: Math.PI / 3.1,
        scanAmount: 0.78,
        waypoints: [
          { x: 14.5, y: 5.2, pause: 0.42, scan: true },
          { x: 18.5, y: 5.2 },
          { x: 18.5, y: 3.5 },
          { x: 15.5, y: 3.5 },
          { x: 15.5, y: 1.5, pause: 0.42, scan: true },
        ],
      },
      {
        // Vault Door Captain guarding the Royal Necklace threshold
        role: "captain",
        patrolMode: "pingpong",
        speed: 104,
        visionRange: 188,
        visionAngle: Math.PI / 3.0,
        scanAmount: 1.0,
        waypoints: [
          { x: 7.2, y: 7.5, pause: 0.5, scan: true },
          { x: 12.8, y: 7.5, pause: 0.5, scan: true },
        ],
      },
      {
        // South Carpet Runner sweeping the lower escape lane
        role: "sentry",
        patrolMode: "loop",
        speed: 105,
        visionRange: 180,
        visionAngle: Math.PI / 3.2,
        scanAmount: 0.65,
        waypoints: [
          { x: 1.5, y: 10.5 },
          { x: 10.0, y: 10.5, pause: 0.35, scan: true },
          { x: 18.5, y: 10.5 },
          { x: 13.5, y: 9.5 },
          { x: 6.5, y: 9.5 },
        ],
      },
      {
        // High-security North Corridor Inspector patrolling above the necklace vault
        role: "captain",
        patrolMode: "pingpong",
        speed: 108,
        visionRange: 186,
        visionAngle: Math.PI / 3.1,
        scanAmount: 0.85,
        waypoints: [
          { x: 7.5, y: 1.5, pause: 0.45, scan: true },
          { x: 10.0, y: 1.5 },
          { x: 12.5, y: 1.5, pause: 0.45, scan: true },
        ],
      },
    ],
  },
];
