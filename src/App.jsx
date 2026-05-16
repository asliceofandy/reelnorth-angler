

import { useState, useEffect, useRef, useCallback } from "react";

// ═══════════════════════════════════════════════════════════════════
// PERSISTENCE LAYER — saves/loads all user data via window.storage
// ═══════════════════════════════════════════════════════════════════
const STORAGE_VERSION = "rna_v1";

async function saveUser(user) {
  try {
    const key = `user:${user.id}`;
    const payload = {
      user,
      catches:       DB.catches[user.id]       || [],
      trips:         DB.trips[user.id]          || [],
      notifications: DB.notifications[user.id]  || [],
    };
    await window.storage.set(key, JSON.stringify(payload));
  } catch(e) { console.warn("saveUser failed:", e); }
}

async function loadUser(userId) {
  try {
    const result = await window.storage.get(`user:${userId}`);
    if (!result) return null;
    const data = JSON.parse(result.value);
    // Merge into DB
    const idx = DB.users.findIndex(u => u.id === userId);
    if (idx > -1) DB.users[idx] = data.user;
    else DB.users.push(data.user);
    DB.catches[userId]       = data.catches       || [];
    DB.trips[userId]         = data.trips          || [];
    DB.notifications[userId] = data.notifications  || [];
    return data.user;
  } catch(e) { console.warn("loadUser failed:", e); return null; }
}

async function saveUserIndex(userList) {
  try {
    // Store a lightweight index of all registered users (id + username + email)
    const index = userList.map(u => ({ id: u.id, username: u.username, email: u.email, password: u.password }));
    await window.storage.set(`${STORAGE_VERSION}:userIndex`, JSON.stringify(index));
  } catch(e) { console.warn("saveUserIndex failed:", e); }
}

async function loadUserIndex() {
  try {
    const result = await window.storage.get(`${STORAGE_VERSION}:userIndex`);
    if (!result) return [];
    return JSON.parse(result.value);
  } catch(e) { return []; }
}

async function deleteUserData(userId) {
  try { await window.storage.delete(`user:${userId}`); } catch(e) {}
}

// Debounced auto-save — call this after any DB mutation
let _saveTimer = null;
function scheduleSave(user) {
  if (!user) return;
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => saveUser(user), 800);
}


const T = {
  bg:"#0d1117", sidebar:"#161b22", card:"#1c2333", cardHover:"#212a3e",
  border:"#30363d", accent:"#00d4ff", accentB:"#ff6b9d", accentC:"#ffd166",
  accentD:"#06ffa5", accentE:"#a78bfa",
  text:"#f0f6fc",
  muted:"#d0d8e4",
  dim:"#9198a1",
  danger:"#ff6b6b",
};

function rgb(h){const r=parseInt(h.slice(1,3),16),g=parseInt(h.slice(3,5),16),b=parseInt(h.slice(5,7),16);return`${r},${g},${b}`;}
function glowBorder(c,op=0.4){return`1px solid rgba(${rgb(c)},${op})`;}
function glowBox(c,op=0.25){return`0 0 16px rgba(${rgb(c)},${op})`;}

const RANKS = [
  {name:"Minnow",          min:0,      max:999,    color:"#778899",icon:"🐟",  coinsOnUnlock:0},
  {name:"Weekend Angler",  min:1000,   max:2999,   color:"#8B7355",icon:"🎣",  coinsOnUnlock:20},
  {name:"River Hand",      min:3000,   max:6999,   color:"#CD7F32",icon:"🌊",  coinsOnUnlock:40},
  {name:"Bronze Angler",   min:7000,   max:14999,  color:"#B87333",icon:"🥉",  coinsOnUnlock:75},
  {name:"Silver Angler",   min:15000,  max:29999,  color:"#C0C0C0",icon:"🥈",  coinsOnUnlock:150},
  {name:"Gold Angler",     min:30000,  max:59999,  color:"#FFD700",icon:"🥇",  coinsOnUnlock:300},
  {name:"Platinum Angler", min:60000,  max:119999, color:"#E5E4E2",icon:"💎",  coinsOnUnlock:500},
  {name:"Elite Angler",    min:120000, max:249999, color:"#FF8C00",icon:"🔱",  coinsOnUnlock:750},
  {name:"Master Angler",   min:250000, max:Infinity,color:"#C4A35A",icon:"👑", coinsOnUnlock:1500},
];
function getRank(s){return RANKS.find(r=>s>=r.min&&s<=r.max)||RANKS[0];}

const SPECIES = {
  "Walleye":{
    color:"#C4A35A",rare:false,minTrophy:28,minWeightTrophy:10,
    legalSize:{AB:38,SK:37,MB:37,ON:40,QC:37,NB:37,NS:37,PEI:37,NL:37,BC:38,YT:38,NT:38,NU:38},
    spawn:"Late April – Mid May (water temp 6–10°C)",
    habitat:"Rocky shoals, river mouths, windswept points, deep structure",
    bestBaits:["Jig & Twister","Live Minnow","Rapala Jigging Rap","Night Crawler","Blade Bait"],
    bestLures:["1/4 oz Chartreuse Jig","Rapala Original Floater","Bomber Long A","Lindy Rig","Erie Dearie"],
    bestTime:"Dawn, dusk, overcast days, windy days",
    diet:"Perch, shiners, ciscoes, crawfish",
    funFacts:["Walleye have a reflective layer (tapetum lucidum) behind their eyes enabling night vision","Canada's most prized table fish","Can live 20+ years","Named for their pearlescent, wall-like eyes"],
    description:"The Walleye is Canada's most iconic freshwater sport fish. A member of the perch family, it thrives in cool, clear lakes and rivers.",
    maxWeight:25, maxLength:42,
  },
  "Northern Pike":{
    color:"#5A8A3C",rare:false,minTrophy:36,minWeightTrophy:15,
    legalSize:{AB:50,SK:50,MB:55,ON:65,QC:60,NB:55,NS:55,PEI:55,NL:55,BC:50,YT:50,NT:50,NU:50},
    spawn:"Early spring just after ice-out (water 4–6°C)",
    habitat:"Weed edges, shallow bays, river backwaters, reed beds",
    bestBaits:["Large Sucker","Cisco","White Sucker","Dead Smelt"],
    bestLures:["Large Spoon","Rapala X-Rap","Bucktail Spinner","Red/White Daredevle","Glide Bait"],
    bestTime:"Early morning, overcast days, spring and fall",
    diet:"Fish, frogs, ducklings, small mammals, crayfish",
    funFacts:["Pike have 700 teeth and can replace them throughout life","Canada's top ambush predator","Can sprint at 15 km/h over short distances","Ancient species dating back 60 million years"],
    description:"The Northern Pike is a ferocious apex predator found throughout Canada. Built for explosive ambush attacks, it's one of the most sought-after sport fish on the continent.",
    maxWeight:40, maxLength:58,
  },
  "Muskellunge":{
    color:"#7A4A3C",rare:true,minTrophy:48,minWeightTrophy:25,
    legalSize:{AB:75,SK:75,MB:75,ON:76,QC:76,NB:76,NS:76,PEI:76,NL:76,BC:75,YT:75,NT:75,NU:75},
    spawn:"May–June (water 10–15°C)",
    habitat:"Large lakes, weed edges, rocky points, deep structure",
    bestBaits:["Large Sucker","Cisco"],
    bestLures:["Bucktail Spinner","Glide Bait","Figure-8 Lure","Bulldawg","Double Cowgirl"],
    bestTime:"Dawn and dusk, overcast days, post-cold-front",
    diet:"Large fish, ducks, muskrats, snakes",
    funFacts:["Called 'the fish of 10,000 casts'","Can live 30+ years","Ontario has the world's best Muskie fishery","A 30 lb Muskie is a true trophy of a lifetime"],
    description:"The Muskellunge is the apex freshwater predator — Canada's largest member of the pike family. It tests both skill and patience to the limit.",
    maxWeight:70, maxLength:72,
  },
  "Tiger Muskie":{
    color:"#cc7722",rare:true,minTrophy:40,minWeightTrophy:15,
    legalSize:{AB:0,SK:0,MB:0,ON:91,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"Does not naturally reproduce — sterile hybrid",
    habitat:"Same waters as both parent species; stocked in some Ontario and western lakes",
    description:"The Tiger Muskie is a naturally occurring (and sometimes stocked) sterile hybrid between Northern Pike and Muskellunge. Identified by a striking pattern of dark vertical bars or tiger stripes on a lighter background, or a mix of oval spots AND bars. Grows extremely fast due to hybrid vigour. One of the most rare and prized catches in Canadian freshwater fishing.",
    bestBait:["Large Sucker","Large Cisco"],
    bestLures:["Large Bucktail","Glide Bait","Double Cowgirl","Large Spoon","Big Jointed Minnow"],
    funFacts:["Sterile hybrid — cannot reproduce naturally","Grows faster than either parent species (hybrid vigour)","Pattern is a mix of pike oval spots and muskie vertical bars","Extremely rare in the wild — a once-in-a-lifetime catch","Some Ontario and western lakes stock Tiger Muskie for sport fishing","Jaw has scales on the upper cheek only — like a muskie"],
    maxWeight:35, maxLength:54,
  },
  "Largemouth Bass":{
    color:"#4A7A5C",rare:false,minTrophy:20,minWeightTrophy:6,
    legalSize:{AB:35,SK:35,MB:35,ON:35,QC:34,NB:30,NS:30,PEI:30,NL:30,BC:35,YT:35,NT:35,NU:35},
    spawn:"Late May – June (water 16–20°C)",
    habitat:"Lily pads, submerged wood, docks, weed edges, shallow coves",
    bestBaits:["Soft Plastic Worm","Crawfish","Large Minnow","Frog"],
    bestLures:["Spinnerbait","Topwater Frog","Chatterbait","Senko Worm","Swimbait"],
    bestTime:"Early morning, late evening, overcast days",
    diet:"Crawfish, frogs, perch, insects, small mammals",
    funFacts:["Protect their nests aggressively — males guard eggs for 2 weeks","Can inhale prey with massive suction","Ontario and BC have excellent Largemouth fisheries","Record Canadian fish exceeded 10 lbs"],
    description:"The Largemouth Bass is arguably North America's most popular sport fish. Known for explosive strikes and acrobatic fights.",
    maxWeight:12, maxLength:28,
  },
  "Smallmouth Bass":{
    color:"#7A6A3C",rare:false,minTrophy:18,minWeightTrophy:4,
    legalSize:{AB:35,SK:35,MB:35,ON:34,QC:34,NB:30,NS:30,PEI:30,NL:30,BC:35,YT:35,NT:35,NU:35},
    spawn:"Late May – June (water 15–18°C)",
    habitat:"Rocky shoals, gravel bottoms, river rapids, clear lakes",
    bestBaits:["Crawfish","Live Minnow","Tube Jig","Night Crawler"],
    bestLures:["Tube Bait","Ned Rig","Drop Shot","Crankbait","Inline Spinner"],
    bestTime:"Morning and evening, rocky wind-blown points",
    diet:"Crawfish, minnows, insects, mayflies, leeches",
    funFacts:["Pound for pound, considered one of the strongest freshwater fish","Can jump multiple times when hooked","Prefers cold, clear water","Called 'the gamest fish that swims' by naturalist James Henshall"],
    description:"The Smallmouth Bass is famed for its incredible fighting ability — explosive jumps, powerful runs, and sheer tenacity on the line.",
    maxWeight:8, maxLength:24,
  },
  "Rock Bass":{
    color:"#8B5E3C",rare:false,minTrophy:10,minWeightTrophy:1,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"May–June over gravel or rocky substrate",
    habitat:"Shallow rocky areas, weed edges, dock pilings; eastern Canada lakes and rivers",
    description:"The Rock Bass is a chunky, saucer-shaped fish with a very distinctive bright red eye, reddish-brown mottled coloring, and a black spot at the rear edge of the gill cover. Often called a redeye or goggle-eye. Common in eastern Canadian lakes alongside smallmouth bass.",
    bestBait:["Crayfish","Small Minnow","Worm","Small Leech"],
    bestLures:["Small Jig","Soft Plastic Crayfish","Inline Spinner","Small Crankbait"],
    funFacts:["Bright red eye is their most distinctive feature","Often found in the same rocky areas as smallmouth bass","Can live up to 10-12 years","Excellent table fare despite small size","Makes a grunting sound when caught"],
    maxWeight:2, maxLength:14,
  },
  "Spotted Bass":{
    color:"#7A9A50",rare:true,minTrophy:16,minWeightTrophy:3,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"May–June over gravel",
    habitat:"Southern Ontario; rivers and reservoirs with rocky or gravelly bottoms",
    description:"The Spotted Bass (Meanmouth Bass) looks like a cross between largemouth and smallmouth. Identified by a row of small dark spots along the lower sides below the lateral line, a shorter jaw than largemouth (not reaching past the eye), and a greenish body. Rare in Canada, mainly found in southern Ontario.",
    bestBait:["Crayfish","Minnow","Worm"],
    bestLures:["Small Jig","Tube Jig","Drop Shot","Crankbait"],
    funFacts:["Rarest of the Canadian bass species","Hybridizes with smallmouth bass ('Meanmouth Bass')","First reported in Ontario relatively recently","Aggressive feeder — hits lures hard","Row of spots along lower body is the key ID feature"],
    maxWeight:6, maxLength:20,
  },
  "Lake Trout":{
    color:"#5A6A9A",rare:false,minTrophy:30,minWeightTrophy:12,
    legalSize:{AB:50,SK:50,MB:55,ON:55,QC:57,NB:55,NS:55,PEI:55,NL:55,BC:55,YT:55,NT:55,NU:55},
    spawn:"October – November (water 8–12°C, over rocky shoals)",
    habitat:"Deep, cold, clear lakes (thermocline 10–30m), rocky points",
    bestBaits:["Large Cisco","Smelt","Whitefish"],
    bestLures:["Spoon (flutter)","Tube Jig","Large Rapala","Lead-head Jig","Dodger + Fly combo"],
    bestTime:"Ice fishing (Jan–Mar), spring open water (May–Jun)",
    diet:"Cisco, smelt, whitefish, sculpin, burbot",
    funFacts:["Can live over 60 years","Deepest lake dwellers — found at 200m+","Canada holds world records for Lake Trout","The Great Bear Lake in NWT produces giants"],
    description:"The Lake Trout is Canada's largest native char, inhabiting the deepest, coldest lakes in the country. A trophy of the northern wilderness.",
    maxWeight:50, maxLength:52,
  },
  "Rainbow Trout":{
    color:"#8A4A7A",rare:false,minTrophy:24,minWeightTrophy:6,
    legalSize:{AB:35,SK:35,MB:35,ON:35,QC:36,NB:35,NS:35,PEI:35,NL:35,BC:30,YT:35,NT:35,NU:35},
    spawn:"March – June (stream-dwelling fish, spring spawn)",
    habitat:"Cold rivers, streams, tailwaters, clear lakes",
    bestBaits:["Spawn Bags","Night Crawler","Power Bait","Drifted Eggs","Live Shrimp"],
    bestLures:["Fly (Elk Hair Caddis, Adams)","Inline Spinner","Kastmaster Spoon","Small Rapala","Nymph Patterns"],
    bestTime:"Morning, overcast, rising water temps in spring",
    diet:"Insects, crawfish, small fish, salmon eggs, leeches",
    funFacts:["BC's steelhead (sea-run rainbow) can exceed 30 lbs","Named for their stunning lateral pink/red stripe","One of the world's most stocked sport fish","Can leap 3m waterfalls when spawning"],
    description:"The Rainbow Trout is among the world's most beautiful fish. In BC, the sea-run steelhead form is considered one of sport fishing's greatest prizes.",
    maxWeight:35, maxLength:45,
  },
  "Brook Trout":{
    color:"#5A7A4A",rare:false,minTrophy:16,minWeightTrophy:3,
    legalSize:{AB:30,SK:30,MB:30,ON:25,QC:30,NB:25,NS:25,PEI:25,NL:25,BC:30,YT:30,NT:30,NU:30},
    spawn:"September – November (fall spawn in gravel streams)",
    habitat:"Cold, clear spring-fed streams, pristine northern lakes",
    bestBaits:["Night Crawler","Small Minnow","Grasshopper","Salmon Eggs"],
    bestLures:["Small Inline Spinner","Dry Fly","Wet Fly Nymph","Micro Jig","Small Spoon"],
    bestTime:"Morning, especially near inlet streams and springs",
    diet:"Insects, worms, small fish, crayfish, frogs",
    funFacts:["Quebec's Assinica region holds the world record at 6.6 kg","Canada's most widespread native trout","Indicator species — only lives in pristine water","The most brilliantly coloured Canadian fish"],
    description:"The Brook Trout is Canada's jewel — with brilliant orange, red, and blue spotted flanks. Found only in the cleanest, coldest waters.",
    maxWeight:10, maxLength:26,
  },
  "Brown Trout":{
    color:"#A07840",rare:false,minTrophy:20,minWeightTrophy:5,
    legalSize:{AB:35,SK:35,MB:35,ON:35,QC:36,NB:35,NS:35,PEI:35,NL:35,BC:35,YT:35,NT:35,NU:35},
    spawn:"October – December (fall spawn in gravel rivers)",
    habitat:"Large rivers, clear limestone streams, deep river pools",
    bestBaits:["Large Minnow","Night Crawler","Sculpin imitation","Crawfish"],
    bestLures:["Rapala Countdown","Large Dry Fly","Streamer","Wooly Bugger","Kwikfish"],
    bestTime:"Night (big browns are mostly nocturnal); evening rise during hatches",
    diet:"Large insects, fish, crayfish, mice (at night)",
    funFacts:["Introduced from Europe in the 1880s","The wariest, most difficult trout to catch","Large brown trout often feed exclusively at night","Can exceed 40 lbs in trophy watersheds"],
    description:"The Brown Trout is renowned as the ultimate fly fishing challenge — cunning, selective, and often enormous. Introduced from Europe but now thriving in Canadian rivers.",
    maxWeight:20, maxLength:36,
  },
  "Chinook Salmon":{
    color:"#C47050",rare:false,minTrophy:36,minWeightTrophy:18,
    legalSize:{AB:45,SK:45,MB:45,ON:45,QC:45,NB:45,NS:45,PEI:45,NL:45,BC:45,YT:45,NT:45,NU:45},
    spawn:"August – November (die after spawning)",
    habitat:"Large Pacific rivers (BC), Great Lakes tributaries (ON)",
    bestBaits:["Herring","Roe Bags","Anchovy"],
    bestLures:["Flasher + Hoochie","Spoon","Large Kwikfish","Diver + Bait","Plug"],
    bestTime:"Early morning trolling in open water; fall river runs",
    diet:"Herring, anchovy, smelt, squid (ocean); stops eating in rivers",
    funFacts:["Canada's largest Pacific salmon — can exceed 60 lbs","Called 'King Salmon' for good reason","BC's Fraser River has world-class runs","Change colour dramatically during spawning"],
    description:"The Chinook Salmon is the king of Canadian Pacific sport fish — massive, powerful, and beautiful. Both ocean trolling and river angling offer world-class fishing.",
    maxWeight:70, maxLength:58,
  },
  "Coho Salmon":{
    color:"#B46040",rare:false,minTrophy:28,minWeightTrophy:10,
    legalSize:{AB:45,SK:45,MB:45,ON:45,QC:45,NB:45,NS:45,PEI:45,NL:45,BC:45,YT:45,NT:45,NU:45},
    spawn:"September – November",
    habitat:"BC coastal rivers, offshore ocean, Great Lakes (introduced)",
    bestBaits:["Herring","Roe","Pink Shrimp"],
    bestLures:["Silver Spoon","Buzz Bomb","Bucktail Fly","Flashtail Wobbler","Coyote Spoon"],
    bestTime:"September–October river runs; summer ocean trolling",
    diet:"Herring, sand lance, krill, squid",
    funFacts:["Known as 'Silver Salmon' for their chrome brightness","Leap completely out of water when hooked","One of the most acrobatic salmon species","BC's Stamp River is legendary for Coho"],
    description:"The Coho Salmon is prized for its aerial acrobatics and chrome brilliance. Whether in BC rivers or the Great Lakes, it puts on an unforgettable fight.",
    maxWeight:15, maxLength:38,
  },
  "Sockeye Salmon":{
    color:"#CC3030",rare:false,minTrophy:24,minWeightTrophy:7,
    legalSize:{AB:45,SK:45,MB:45,ON:45,QC:45,NB:45,NS:45,PEI:45,NL:45,BC:45,YT:45,NT:45,NU:45},
    spawn:"July – October (BC rivers)",
    habitat:"BC rivers, Okanagan Lake, Adams River area",
    bestBaits:["Not traditionally bait-caught; snagging runs in season"],
    bestLures:["Small Pink Fly","Bead Imitation","Comet Fly","Pink Shrimp imitation"],
    bestTime:"Peak Adams River run (October, every 4 years)",
    diet:"Zooplankton in ocean; doesn't feed in rivers",
    funFacts:["Canada's most commercially valuable salmon","The Adams River run can exceed 4 million fish","Turn brilliant red with green head during spawning","BC's Okanagan sockeye are landlocked (kokanee)"],
    description:"The Sockeye is one of BC's most iconic salmon, painting rivers red and green during spawning. The Adams River run is one of nature's greatest spectacles.",
    maxWeight:10, maxLength:33,
  },
  "Pink Salmon":{
    color:"#E8A0B0",rare:false,minTrophy:18,minWeightTrophy:5,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"August–September in short coastal streams",
    habitat:"Pacific coastal rivers and streams; ocean off BC and Alaska coasts",
    description:"The Pink Salmon (Humpback) is the smallest and most abundant Pacific salmon. Males develop a distinctive large hump on their back during spawning. Bright silver with large oval black spots on the back and tail. Most commonly found canned but excellent fresh.",
    bestBait:["Small Pink Lure","Spoon","Spinner","Pink Fly","Roe Bag / Spawn"],
    bestLures:["Small Spoon","Inline Spinner","Pink Bucktail"],
    funFacts:["Smallest Pacific salmon — usually 3-5 lbs","Males grow a prominent hump before spawning","2-year life cycle — shortest of all Pacific salmon","Most abundant Pacific salmon by numbers","Migrate in huge even-year and odd-year runs"],
    maxWeight:8, maxLength:28,
  },
  "Chum Salmon":{
    color:"#B8955A",rare:false,minTrophy:28,minWeightTrophy:12,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"October–November in lower river reaches",
    habitat:"Pacific coastal rivers; ocean off BC and Alaska; some Yukon River runs",
    description:"The Chum Salmon (Dog Salmon) is a large, lean Pacific salmon identified by white gums, no tail spots, and striking calico green-purple banding during spawning. Highly valued for its roe (keta caviar). Lean flesh is great smoked or dried.",
    bestBait:["Spoon","Spinner","Fly","Roe Bag / Spawn","Herring"],
    bestLures:["Large Spoon","Bucktail","Flasher Rig"],
    funFacts:["White gums distinguish it from all other salmon","Calico banding during spawning is unmistakable","Roe is one of the most valuable salmon products","Largest home range of Pacific salmon — some travel 3,000km","Also called Dog Salmon — traditionally fed to sled dogs"],
    maxWeight:22, maxLength:40,
  },
  "Atlantic Salmon":{
    color:"#7A9EC4",rare:true,minTrophy:36,minWeightTrophy:15,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:63,NS:63,PEI:0,NL:63,BC:0,YT:0,NT:0,NU:0},
    spawn:"October–November in cold clear rivers",
    habitat:"Eastern Canadian rivers (Miramichi, Restigouche, Margaree); landlocked in some Quebec lakes",
    description:"The Atlantic Salmon is the only salmon in this group that is not Pacific. Distinguished by X-shaped or cross-shaped black spots on a silver-blue body, no hump, and a streamlined form. Wild Atlantic salmon are heavily protected across eastern Canada. The Miramichi and Restigouche rivers are world-famous salmon fisheries.",
    bestBait:["Wet Fly","Dry Fly","Spey Fly","Streamer","Muddler"],
    bestLures:["Fly (Dry)","Fly (Nymph)","Small Spoon","Spinner"],
    funFacts:["Can be caught multiple times — unlike Pacific salmon they can survive spawning","Wild Atlantic salmon stocks are critically low and highly protected","Sea-run fish return to the exact river they were born in","World record exceeds 79 lbs","The landlocked form in Quebec is called Ouananiche"],
    maxWeight:40, maxLength:50,
  },
  "Arctic Char":{
    color:"#FF8C5A",rare:true,minTrophy:28,minWeightTrophy:8,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"August–October in cold Arctic rivers and lake outlets",
    habitat:"Cold Arctic and subarctic lakes and rivers; Nunavut, NWT, northern Labrador, Yukon, northern Quebec",
    description:"The Arctic Char is a stunning char species found in Canada's northern wilderness. Identified by pale pink, orange or cream spots on a silver-green body, and a vivid orange or red belly during spawning. Closely related to brook trout and lake trout. One of the most beautiful freshwater fish in Canada.",
    bestBait:["Small Bright Spoon","Spinner","Fly (Streamer)","Small Lure","Flashy Jig"],
    bestLures:["Small Spoon","Inline Spinner","Streamer Fly","Flashy Jig"],
    funFacts:["Can survive in water just above freezing","Some populations are landlocked, others are sea-run (anadromous)","One of the northernmost freshwater fish species on Earth","The spots are pale/cream/pink — NOT dark like trout spots","A close relative of brook trout and lake trout"],
    maxWeight:20, maxLength:36,
  },
  "Yellow Perch":{
    color:"#C4822A",rare:false,minTrophy:12,minWeightTrophy:1.5,
    legalSize:{AB:20,SK:20,MB:20,ON:20,QC:20,NB:20,NS:20,PEI:20,NL:20,BC:20,YT:20,NT:20,NU:20},
    spawn:"April – May (water 7–9°C, over weeds or rocks)",
    habitat:"Shallow lakes, bays, weedy areas, river backwaters",
    bestBaits:["Small Minnow","Worm","Meal Worm","Small Leech"],
    bestLures:["Small Jig (1/16 oz)","Micro Blade Bait","Small Rapala","Ice Jig","Nymph"],
    bestTime:"Morning, evening; excellent ice fishing target (Dec–Mar)",
    diet:"Insects, zooplankton, small fish, crawfish, worms",
    funFacts:["Travel in schools of hundreds","Excellent table fare — among the best-tasting freshwater fish","Top ice fishing target across the Prairies","Can reach a 'jumbo' size of 14+ inches"],
    description:"Yellow Perch may be small but they are an absolute blast to catch, especially through the ice. Considered some of the finest table fare in freshwater.",
    maxWeight:3, maxLength:16,
  },
  "Channel Catfish":{
    color:"#7A7A5A",rare:false,minTrophy:24,minWeightTrophy:8,
    legalSize:{AB:35,SK:35,MB:35,ON:35,QC:35,NB:35,NS:35,PEI:35,NL:35,BC:35,YT:35,NT:35,NU:35},
    spawn:"Late June – July (water 21–29°C, in holes and cavities)",
    habitat:"Large rivers, reservoirs, deep river pools, river bends",
    bestBaits:["Chicken Liver","Stink Bait","Cut Shad","Night Crawler","Blood Bait"],
    bestLures:["Egg Sinker Rig","Santee Rig","Float Rig","Carolina Rig"],
    bestTime:"Night fishing (catfish are primarily nocturnal)",
    diet:"Fish, crayfish, insects, clams, snails, plant matter",
    funFacts:["Have over 100,000 taste buds — an entire body of taste","Best fished at night on the bottom","Red River in Manitoba is world-famous for Channel Cats","Can exceed 40 lbs in large Canadian rivers"],
    description:"The Channel Catfish is a powerful river fighter best pursued after dark. Manitoba's Red River produces some of the largest channel cats in the world.",
    maxWeight:30, maxLength:42,
  },
  "Lake Sturgeon":{
    color:"#6A6A6A",rare:true,minTrophy:60,minWeightTrophy:40,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"May – June (water 14–18°C, over rocky shoals)",
    habitat:"Large rivers, deep river channels, Lake of the Woods, St. Lawrence",
    bestBaits:["Night Crawler","Cut Sucker","Spawn Bags","Fresh Shrimp"],
    bestLures:["Heavy Bottom Rig","Egg Sinker","Dipsey Diver Rig"],
    bestTime:"Spring run (May–June), fall (September–October)",
    diet:"Clams, snails, crawfish, worms, insect larvae (sucked from bottom)",
    funFacts:["Living fossil — unchanged for 136 million years","Can live 150+ years and grow to 600+ lbs","Catch-and-release ONLY in Canada — fully protected","A 100-year-old fish is not uncommon to catch"],
    description:"The Lake Sturgeon is Canada's prehistoric giant — a living fossil that can outlive your grandchildren. Strictly catch-and-release, encountering one is a once-in-a-lifetime privilege.",
    maxWeight:200, maxLength:96,
  },
  "Arctic Grayling":{
    color:"#7A7ACC",rare:true,minTrophy:20,minWeightTrophy:3,
    legalSize:{AB:30,SK:30,MB:30,ON:30,QC:30,NB:30,NS:30,PEI:30,NL:30,BC:30,YT:30,NT:30,NU:30},
    spawn:"May – June (after ice-out, over gravel beds)",
    habitat:"Clean, fast-moving rivers, subarctic and arctic streams, clear northern lakes",
    bestBaits:["Dry Fly","Small Nymph","Maggot"],
    bestLures:["Small Inline Spinner","Mepps Aglia","Small Fly Spoon","Dry Fly (any attractor pattern)"],
    bestTime:"Morning and evening insect hatches; any surface activity",
    diet:"Insects (primary), small fish, zooplankton",
    funFacts:["The enormous dorsal fin is used in courtship displays","Found only in pristine Arctic and subarctic waters","Their presence indicates exceptional water quality","Can be caught on virtually any small fly"],
    description:"The Arctic Grayling is one of Canada's most beautiful wilderness fish — with its sail-like violet dorsal fin, it inhabits only the cleanest northern rivers. A bucket-list species.",
    maxWeight:6, maxLength:24,
  },
  "Burbot":{
    color:"#8A8A6A",rare:false,minTrophy:20,minWeightTrophy:5,
    legalSize:{AB:40,SK:40,MB:40,ON:40,QC:40,NB:40,NS:40,PEI:40,NL:40,BC:40,YT:40,NT:40,NU:40},
    spawn:"January – March (under ice in mid-winter!)",
    habitat:"Deep, cold lakes and rivers; often near bottom structure",
    bestBaits:["Dead Smelt","Cut Sucker","Liver","Live Minnow"],
    bestLures:["Heavy Jig","Spoon jigged aggressively","Tube Jig"],
    bestTime:"Ice fishing (December–February) — peak winter bite",
    diet:"Fish, crayfish, insects, clams, worms",
    funFacts:["The only freshwater member of the cod family","Spawns under ice in mid-winter — the coldest-spawning Canadian fish","Has a single chin barbel (like a catfish)","Excellent table fare — nicknamed 'poor man's lobster'"],
    description:"The Burbot is Canada's strangest freshwater fish — a cod-relative that spawns under ice in January. Often caught incidentally while ice fishing for perch or walleye.",
    maxWeight:14, maxLength:32,
  },
  "Carp":{
    color:"#B09040",rare:false,minTrophy:28,minWeightTrophy:15,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"May – July (water 18–25°C, in shallow weedy areas)",
    habitat:"Warm, shallow lakes, slow rivers, reservoirs with soft bottoms",
    bestBaits:["Corn","Dough Ball","Boilie","Bread","Sweet Corn"],
    bestLures:["Boilie Rig","Hair Rig","Method Feeder","Floating Bread"],
    bestTime:"Morning and evening on warm summer days",
    diet:"Plant material, insects, worms, molluscs, seeds",
    funFacts:["Can live 50+ years and exceed 80 lbs in Europe","Ontario's Grand River has produced 40+ lb carp","Growing in popularity as a sport fish in Canada","Incredibly strong fighters — will test your tackle"],
    description:"The Common Carp is an underappreciated giant. Though invasive in many Canadian waters, it provides some of the most powerful fights in freshwater fishing.",
    maxWeight:50, maxLength:48,
  },
  "Goldeye":{
    color:"#C4A020",rare:false,minTrophy:14,minWeightTrophy:1.5,
    legalSize:{AB:25,SK:25,MB:25,ON:25,QC:25,NB:25,NS:25,PEI:25,NL:25,BC:25,YT:25,NT:25,NU:25},
    spawn:"May – June (water warming in prairie rivers)",
    habitat:"Murky prairie rivers, large turbid lakes, river mouths",
    bestBaits:["Fly","Small Minnow","Worm"],
    bestLures:["Dry Fly","Small Spinner","Tiny Spoon"],
    bestTime:"Evening rise — excellent dry fly fishing at dusk",
    diet:"Insects, small fish, zooplankton",
    funFacts:["Smoked Goldeye from Winnipeg is a Canadian delicacy","Has brilliant gold-coloured eyes (hence the name)","A popular fly fishing target on prairie rivers","Manitoba's Red River has excellent Goldeye populations"],
    description:"The Goldeye is a Prairie classic — a surprisingly willing fly fishing target in Manitoba and Saskatchewan rivers, especially at dusk.",
    maxWeight:2, maxLength:14,
  },
  "Sauger":{
    color:"#A08040",rare:false,minTrophy:20,minWeightTrophy:3,
    legalSize:{AB:35,SK:35,MB:37,ON:38,QC:37,NB:37,NS:37,PEI:37,NL:37,BC:37,YT:37,NT:37,NU:37},
    spawn:"April – May (similar to Walleye)",
    habitat:"Large turbid rivers, river channels, below dams",
    bestBaits:["Live Minnow","Leech","Night Crawler"],
    bestLures:["Jig","Blade Bait","Jigging Rap","Lindy Rig"],
    bestTime:"Evening and night on large river systems",
    diet:"Small fish, crayfish, insects",
    funFacts:["Often mistaken for Walleye — look for the spotted dorsal fin","Tolerates murkier water than Walleye","The Saskatchewan River holds excellent Sauger populations","A Walleye/Sauger hybrid exists ('Saugeye')"],
    description:"The Sauger is Walleye's smaller, river-loving cousin. Equally tasty and just as fun to catch, it haunts the big prairie rivers of central Canada.",
    maxWeight:6, maxLength:24,
  },
  "Freshwater Drum":{
    color:"#8899aa",rare:false,minTrophy:28,minWeightTrophy:10,
    legalSize:{AB:0,SK:0,MB:0,ON:0,QC:0,NB:0,NS:0,PEI:0,NL:0,BC:0,YT:0,NT:0,NU:0},
    spawn:"Late May – June (water temp 15–20°C)",
    habitat:"Large rivers, lakes with sandy or rocky bottoms, often near current",
    description:"The Freshwater Drum (sheepshead) is the only member of the drum family found in freshwater in Canada. Known for its deep rounded body, small downward-pointing mouth, and the unusual drumming sound it makes with its swim bladder. Excellent fighters and underrated table fare.",
    bestBait:["Crawfish","Nightcrawlers","Mussels","Cut bait","Jigs"],
    bestLures:["Bottom Rig","Carolina Rig","Small Jig","Tube Jig"],
    funFacts:["Can make a drumming sound using muscles against their swim bladder","Also called sheepshead or gaspergou","One of the longest-lived freshwater fish — can live 70+ years","Have powerful pharyngeal teeth for crushing mollusks"],
    maxWeight:25, maxLength:36,
  },
};

const PROVINCE_LOCATIONS = {
  BC:["Fraser River","Thompson River","Okanagan Lake","Kootenay Lake","Cowichan River","Harrison Lake","Shuswap Lake","Chilko River","Dean River","Babine River","Stuart Lake","Adams River","Stave Lake","Pitt Lake","Powell Lake"],
  AB:["Lake Athabasca","Lesser Slave Lake","Lac La Biche","Pigeon Lake","Gull Lake","Sylvan Lake","North Saskatchewan River","Oldman River","Bow River","Ghost Lake Reservoir","Cold Lake","Wabamun Lake","Crimson Lake","Baptiste Lake","Abraham Lake"],
  SK:["Lac La Ronge","Tobin Lake","Last Mountain Lake","Anglin Lake","Christopher Lake","Emma Lake","Candle Lake","Waskesiu Lake","Cowan Lake","Reindeer Lake","Buffalo Pound Lake","Katepwa Lake","Crooked Lake","Narrow Hills","Murray Lake"],
  MB:["Lake Winnipeg","Lake Manitoba","Shoal Lake","Pelican Lake","Clear Lake","Otter Lake","Dauphin Lake","Red River","Winnipeg River","Lake Winnipegosis","Falcon Lake","West Hawk Lake","Whiteshell River","Lac du Bonnet","Waskaiowaka Lake"],
  ON:["Lake Erie","Lake Ontario","Lake Huron","Lake Superior","Lake Simcoe","Muskoka Lakes","Kawarthas","Lake Nipissing","St. Lawrence River","Ottawa River","French River","Georgian Bay","Lake of the Woods","Rainy Lake","Temagami"],
  QC:["St. Lawrence River","Lac Saint-Jean","Ottawa River","Lac Memphrémagog","Gatineau River","Lac des Deux Montagnes","Rivière-des-Outaouais","Lac Champlain","Lac Massawippi","Lac Aylmer","St. Francis River","Lac Saint-Pierre","Richelieu River","Yamaska River","Lac Bouchette"],
  NB:["Miramichi River","St. John River","Oromocto River","Tobique River","Grand Lake","Mactaquac Lake","Belleisle Bay","Long Lake","Nashwaak River","Restigouche River","Salmon River","Kennebecasis River","Hampton River","Mill Creek","Magaguadavic River"],
  NS:["Bras d'Or Lake","Kejimkujik Lake","Annapolis River","Mersey River","West River","Shubenacadie River","Musquodoboit River","Sheet Harbour","Tobeatic Wilderness","Liscomb River","Philip River","Margaree River","Medway River","LaHave River","Gold River"],
  PEI:["Winter River","Clyde River","West River","Trout River","Wheatley River","Elliott River","Dunk River","Mill River","Hunter River","Montague River","Brudenell River","Cardigan River","Morell River","Naufrage River","Pisquid River"],
  NL:["Humber River","Gander River","Exploits River","Grand Lake","Red Indian Lake","Terra Nova Lake","Salmon River","Torrent River","Portland Creek","Western Brook Pond","Serpentine Lake","Victoria Lake","Stephen Pond","Deer Lake","Meelpaeg Lake"],
  YT:["Yukon River","Teslin Lake","Atlin Lake","Kusawa Lake","Kluane Lake","Tagish Lake","Marsh Lake","Dezadeash Lake","McClintock River","Big Salmon River","Takhini River","Nordenskiold River","Braeburn Lake","Fox Lake","Twin Lakes"],
  NT:["Great Slave Lake","Great Bear Lake","Mackenzie River","Yellowknife River","Ingraham Trail Lakes","Nonacho Lake","Lac La Martre","Taltson River","Lockhart River","Artillery Lake","Aylmer Lake","Clinton-Colden Lake","Beechey Lake","Mackay Lake","Walmsley Lake"],
  NU:["Baker Lake","Kivalliq Region Lakes","Iqaluit Area Lakes","Dubawnt Lake","Kazan River","Thelon River","Rankin Inlet Area","Coral Harbour Area","Kugluktuk River","Back River","Hood River","Burnside River","Coppermine River","Ellice River","Hayes River"],
};

const PROVINCE_COORDS = {
  BC: {lat:54.0, lon:-125.0},  AB: {lat:55.0, lon:-115.0},
  SK: {lat:54.0, lon:-105.0},  MB: {lat:54.0, lon:-97.0},
  ON: {lat:50.0, lon:-86.0},   QC: {lat:52.0, lon:-72.0},
  NB: {lat:46.5, lon:-66.5},   NS: {lat:45.0, lon:-63.0},
  PEI:{lat:46.3, lon:-63.1},   NL: {lat:53.0, lon:-59.0},
  YT: {lat:63.0, lon:-135.0},  NT: {lat:65.0, lon:-118.0},
  NU: {lat:66.0, lon:-85.0},
};

function wmoToWeather(code, isDay){
  if(code===0)       return "☀️ Sunny";
  if(code<=2)        return "⛅ Partly Cloudy";
  if(code===3)       return "☁️ Overcast";
  if(code<=49)       return "🌫️ Foggy";
  if(code<=59)       return "🌧️ Light Rain";
  if(code<=69)       return "🌧️ Light Rain";
  if(code<=79)       return "❄️ Cold/Snowy";
  if(code<=82)       return "🌧️ Light Rain";
  if(code<=84)       return "❄️ Cold/Snowy";
  if(code<=99)       return "🌩️ Thunderstorm";
  return "⛅ Partly Cloudy";
}

async function fetchWeatherForProvince(province){
  const coords = PROVINCE_COORDS[province];
  if(!coords) return null;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=weather_code,wind_speed_10m,temperature_2m,is_day,cloud_cover,pressure_msl&wind_speed_unit=kmh&timezone=auto`;
    const res = await fetch(url);
    if(!res.ok) return null;
    const data = await res.json();
    const cur = data.current;
    const weatherStr = wmoToWeather(cur.weather_code, cur.is_day);
    const windKmh = cur.wind_speed_10m;
    return {
      weather: windKmh >= 30 ? "🌬️ Windy" : weatherStr,
      airTemp: Math.round(cur.temperature_2m),
      windSpeed: Math.round(windKmh),
      pressure: Math.round(cur.pressure_msl),
      cloudCover: Math.round(cur.cloud_cover||0),
    };
  } catch(e){
    return null;
  }
}

const LOCATION_COORDS = {

  "Fraser River":{lat:49.1513,lng:-121.9990},"Thompson River":{lat:50.6745,lng:-120.3273},
  "Okanagan Lake":{lat:49.8801,lng:-119.4901},"Kootenay Lake":{lat:49.5690,lng:-116.8255},
  "Cowichan River":{lat:48.7784,lng:-124.0420},"Harrison Lake":{lat:49.5437,lng:-121.7884},
  "Shuswap Lake":{lat:50.9167,lng:-119.3000},"Chilko River":{lat:51.6200,lng:-124.1900},
  "Dean River":{lat:52.5200,lng:-126.9000},"Babine River":{lat:55.3500,lng:-126.5000},
  "Stuart Lake":{lat:54.4800,lng:-124.5200},"Adams River":{lat:50.8500,lng:-119.6500},
  "Stave Lake":{lat:49.4200,lng:-122.3600},"Pitt Lake":{lat:49.3700,lng:-122.5800},
  "Powell Lake":{lat:49.9300,lng:-124.5100},"Stamp River":{lat:49.2800,lng:-124.7600},
  "Skeena River":{lat:54.5200,lng:-128.6000},"Campbell River":{lat:50.0147,lng:-125.2445},

  "Lake Athabasca":{lat:59.1167,lng:-110.0000},"Lesser Slave Lake":{lat:55.4500,lng:-115.5000},
  "Lac La Biche":{lat:54.7700,lng:-111.9700},"Pigeon Lake":{lat:53.0000,lng:-114.0000},
  "Gull Lake":{lat:52.5667,lng:-114.0000},"Sylvan Lake":{lat:52.3167,lng:-114.1000},
  "North Saskatchewan River":{lat:53.5400,lng:-113.4900},"Oldman River":{lat:49.7200,lng:-112.8100},
  "Bow River":{lat:51.0500,lng:-114.0700},"Ghost Lake Reservoir":{lat:51.2300,lng:-114.6700},
  "Cold Lake":{lat:54.4600,lng:-110.1800},"Wabamun Lake":{lat:53.5500,lng:-114.4500},
  "Baptiste Lake":{lat:54.3000,lng:-114.7000},"Abraham Lake":{lat:52.2000,lng:-116.6000},
  "Crowsnest River":{lat:49.6300,lng:-114.4400},

  "Lac La Ronge":{lat:55.1000,lng:-105.3000},"Tobin Lake":{lat:53.7700,lng:-103.5300},
  "Last Mountain Lake":{lat:51.1000,lng:-105.1500},"Anglin Lake":{lat:54.1000,lng:-105.6000},
  "Christopher Lake":{lat:53.6700,lng:-105.8700},"Emma Lake":{lat:53.5800,lng:-105.8500},
  "Candle Lake":{lat:53.8000,lng:-105.3000},"Waskesiu Lake":{lat:53.9200,lng:-106.0800},
  "Cowan Lake":{lat:54.2000,lng:-107.2000},"Reindeer Lake":{lat:57.5000,lng:-102.3000},
  "Katepwa Lake":{lat:50.5500,lng:-103.6200},"Narrow Hills":{lat:54.0000,lng:-104.5000},
  "Murray Lake":{lat:54.5000,lng:-103.0000},"Crooked Lake":{lat:50.4500,lng:-103.2500},

  "Lake Winnipeg":{lat:52.1000,lng:-97.2500},"Lake Manitoba":{lat:51.0000,lng:-98.7500},
  "Shoal Lake":{lat:49.9300,lng:-95.0200},"Pelican Lake":{lat:49.3600,lng:-99.3500},
  "Clear Lake":{lat:50.6700,lng:-99.9400},"Otter Lake":{lat:52.5000,lng:-99.0000},
  "Dauphin Lake":{lat:51.2500,lng:-100.0400},"Red River":{lat:49.8900,lng:-97.1300},
  "Winnipeg River":{lat:50.0000,lng:-95.5000},"Lake Winnipegosis":{lat:52.0000,lng:-100.0000},
  "Falcon Lake":{lat:49.7400,lng:-95.3300},"West Hawk Lake":{lat:49.7700,lng:-95.1800},
  "Whiteshell River":{lat:49.8000,lng:-95.2500},"Lac du Bonnet":{lat:50.2500,lng:-96.0700},
  "Waskaiowaka Lake":{lat:57.0000,lng:-99.0000},

  "Lake Erie":{lat:42.3000,lng:-81.0000},"Lake Ontario":{lat:43.7000,lng:-77.7200},
  "Lake Huron":{lat:45.0000,lng:-82.5000},"Lake Superior":{lat:47.7000,lng:-87.5000},
  "Lake Simcoe":{lat:44.4500,lng:-79.4000},"Muskoka Lakes":{lat:45.1000,lng:-79.5000},
  "Kawarthas":{lat:44.5000,lng:-78.2000},"Lake Nipissing":{lat:46.2500,lng:-79.8000},
  "St. Lawrence River":{lat:44.2300,lng:-76.5000},"Ottawa River":{lat:45.4000,lng:-75.7000},
  "French River":{lat:45.8200,lng:-80.0000},"Georgian Bay":{lat:44.8800,lng:-80.2500},
  "Lake of the Woods":{lat:49.4000,lng:-94.5000},"Rainy Lake":{lat:48.5500,lng:-93.5000},
  "Temagami":{lat:47.0500,lng:-79.8000},

  "St. Lawrence River":{lat:46.8400,lng:-71.2400},"Lac Saint-Jean":{lat:48.6700,lng:-72.0000},
  "Gatineau River":{lat:45.8200,lng:-75.7000},"Lac Memphrémagog":{lat:45.0000,lng:-72.2500},
  "Rivière-des-Outaouais":{lat:45.5500,lng:-74.3000},"Lac Champlain":{lat:44.9200,lng:-73.3500},
  "Lac Massawippi":{lat:45.1700,lng:-71.9200},"Lac Aylmer":{lat:45.7000,lng:-71.5000},
  "St. Francis River":{lat:45.5000,lng:-72.0000},"Lac Saint-Pierre":{lat:46.1700,lng:-72.8700},
  "Lac Bouchette":{lat:48.2500,lng:-72.1700},"Yamaska River":{lat:45.7000,lng:-72.9000},

  "Miramichi River":{lat:47.0300,lng:-65.5000},"St. John River":{lat:45.9700,lng:-66.6400},
  "Tobique River":{lat:47.0500,lng:-67.4000},"Grand Lake":{lat:45.9000,lng:-66.1000},
  "Mactaquac Lake":{lat:45.9600,lng:-67.0000},"Restigouche River":{lat:47.9700,lng:-66.7000},
  "Nashwaak River":{lat:46.2000,lng:-66.7000},"Salmon River":{lat:46.4000,lng:-65.5000},

  "Bras d'Or Lake":{lat:45.9500,lng:-60.8500},"Kejimkujik Lake":{lat:44.4300,lng:-65.2100},
  "Annapolis River":{lat:44.7600,lng:-65.5100},"Mersey River":{lat:44.2000,lng:-65.0000},
  "Margaree River":{lat:46.2000,lng:-61.0000},"Shubenacadie River":{lat:45.1000,lng:-63.4000},
  "Musquodoboit River":{lat:44.9500,lng:-63.1500},"LaHave River":{lat:44.3500,lng:-64.6000},
  "Tobeatic Wilderness":{lat:44.0000,lng:-65.5000},"Philip River":{lat:45.6000,lng:-63.0000},

  "Winter River":{lat:46.3500,lng:-63.1000},"Clyde River":{lat:46.2500,lng:-63.3500},
  "West River":{lat:46.2800,lng:-63.3800},"Trout River":{lat:46.5000,lng:-63.8000},
  "Wheatley River":{lat:46.3700,lng:-63.0500},"Dunk River":{lat:46.3000,lng:-63.7000},
  "Mill River":{lat:46.8000,lng:-64.1000},"Montague River":{lat:46.1700,lng:-62.6500},
  "Brudenell River":{lat:46.1500,lng:-62.6800},"Morell River":{lat:46.4200,lng:-62.8500},
  "Naufrage River":{lat:46.5000,lng:-62.6000},"Pisquid River":{lat:46.3800,lng:-63.0000},

  "Humber River":{lat:49.0200,lng:-57.8000},"Gander River":{lat:49.0000,lng:-55.0000},
  "Exploits River":{lat:49.0000,lng:-55.5000},"Grand Lake":{lat:48.7000,lng:-57.5000},
  "Red Indian Lake":{lat:48.8000,lng:-57.1000},"Salmon River":{lat:49.5000,lng:-56.0000},
  "Torrent River":{lat:49.9000,lng:-56.8000},"Portland Creek":{lat:50.5000,lng:-57.8000},
  "Western Brook Pond":{lat:49.8000,lng:-57.9500},"Victoria Lake":{lat:48.6500,lng:-57.3000},
  "Meelpaeg Lake":{lat:48.3000,lng:-56.8000},"Stephen Pond":{lat:49.1000,lng:-57.3000},
  "Deer Lake":{lat:49.1700,lng:-57.4300},

  "Yukon River":{lat:62.8000,lng:-138.5000},"Teslin Lake":{lat:60.1500,lng:-132.7000},
  "Atlin Lake":{lat:59.5800,lng:-133.6800},"Kusawa Lake":{lat:60.5000,lng:-136.2000},
  "Kluane Lake":{lat:61.0000,lng:-138.4000},"Tagish Lake":{lat:60.0000,lng:-134.3000},
  "Marsh Lake":{lat:60.4500,lng:-134.5000},"Dezadeash Lake":{lat:60.5000,lng:-137.0000},
  "Takhini River":{lat:60.8000,lng:-135.5000},"Nordenskiold River":{lat:62.0000,lng:-136.5000},
  "Big Salmon River":{lat:61.5000,lng:-134.5000},"Fox Lake":{lat:61.4000,lng:-135.5000},
  "Braeburn Lake":{lat:61.5500,lng:-135.8000},

  "Great Slave Lake":{lat:61.6700,lng:-114.0000},"Great Bear Lake":{lat:66.0000,lng:-120.0000},
  "Mackenzie River":{lat:65.0000,lng:-125.0000},"Yellowknife River":{lat:62.4500,lng:-114.3500},
  "Nonacho Lake":{lat:62.5000,lng:-109.5000},"Lockhart River":{lat:63.5000,lng:-109.0000},
  "Artillery Lake":{lat:63.1500,lng:-107.7000},"Taltson River":{lat:62.5000,lng:-110.0000},

  "Baker Lake":{lat:64.3200,lng:-96.0200},"Dubawnt Lake":{lat:63.2000,lng:-101.5000},
  "Kazan River":{lat:65.0000,lng:-100.0000},"Thelon River":{lat:64.5000,lng:-99.0000},
  "Rankin Inlet Area":{lat:62.8100,lng:-92.0900},"Iqaluit Area Lakes":{lat:63.7500,lng:-68.5000},
  "Kugluktuk River":{lat:67.8300,lng:-115.1000},"Back River":{lat:65.0000,lng:-97.0000},
  "Kivalliq Region Lakes":{lat:62.0000,lng:-96.0000},
};

const PROVINCES = [
  {code:"BC",name:"British Columbia"},{code:"AB",name:"Alberta"},
  {code:"SK",name:"Saskatchewan"},{code:"MB",name:"Manitoba"},
  {code:"ON",name:"Ontario"},{code:"QC",name:"Quebec"},
  {code:"NB",name:"New Brunswick"},{code:"NS",name:"Nova Scotia"},
  {code:"PEI",name:"Prince Edward Island"},{code:"NL",name:"Newfoundland & Labrador"},
  {code:"YT",name:"Yukon"},{code:"NT",name:"Northwest Territories"},
  {code:"NU",name:"Nunavut"},
];

const WEATHER   = ["☀️ Sunny","⛅ Partly Cloudy","☁️ Overcast","🌧️ Light Rain","🌬️ Windy","🌫️ Foggy","🌩️ Thunderstorm","❄️ Cold/Snowy"];
const WATER     = ["Crystal Clear","Clear","Slightly Stained","Stained","Murky","Green Algae","Post-Rain Runoff","Icy/Slush"];
const ALL_BAITS = ["Jig & Twister","Rapala","Spinnerbait","Live Minnow","PowerBait","Spoon","Crankbait","Soft Plastic","Fly (Dry)","Fly (Nymph)","Worm / Night Crawler","Large Bucktail","Topwater Frog","Chatterbait","Ned Rig","Drop Shot","Swimbait","Boilie","Roe Bag / Spawn","Cut Bait","Chicken Liver","Stink Bait","Corn","Dough Ball","Tube Jig","Blade Bait"];

const SHOP_ITEMS = [

  {id:"hat_none",    cat:"hat", name:"No Hat",        price:0,   color:"transparent",desc:"Bare head, OG style",default:true},
  {id:"hat_cap_blue",cat:"hat", name:"Blue Ball Cap", price:30,  color:"#1a4a8a",desc:"Classic navy blue fishing cap",icon:"🧢"},
  {id:"hat_cap_red", cat:"hat", name:"Red Ball Cap",  price:30,  color:"#8a1a1a",desc:"Bold red baseball cap",icon:"🧢"},
  {id:"hat_bucket",  cat:"hat", name:"Bucket Hat",    price:45,  color:"#5a4a2a",desc:"Wide brim sun protection",icon:"🎩"},
  {id:"hat_trucker", cat:"hat", name:"Trucker Hat",   price:55,  color:"#1a5a3a",desc:"Green mesh trucker cap",icon:"🧢"},
  {id:"hat_toque",   cat:"hat", name:"Winter Toque",  price:45,  color:"#2a3a8a",desc:"Essential for ice fishing",icon:"🎿"},
  {id:"hat_cowboy",  cat:"hat", name:"Cowboy Hat",    price:80,  color:"#5a3a1a",desc:"Wide-brim western style",icon:"🤠"},
  {id:"hat_beanie",  cat:"hat", name:"Camo Beanie",   price:50,  color:"#3a4a2a",desc:"Woodland camo knit beanie",icon:"🎿"},
  {id:"hat_visor",   cat:"hat", name:"Gold Visor",    price:160, color:"#C4A020",desc:"Champion-level sun visor",icon:"🌟"},
  {id:"hat_legend",  cat:"hat", name:"Master Crown",  price:500, color:"#C4A35A",desc:"Only true Masters wear this",icon:"👑"},

  {id:"top_tshirt",  cat:"top", name:"White T-Shirt", price:0,   color:"#dddddd",desc:"Starter shirt",default:true,icon:"👕"},
  {id:"top_flannel", cat:"top", name:"Red Flannel",   price:50,  color:"#8a2a2a",desc:"Classic Canadian flannel",icon:"🪵"},
  {id:"top_vest",    cat:"top", name:"Olive Vest",    price:65,  color:"#4a5a2a",desc:"Multi-pocket fishing vest",icon:"🦺"},
  {id:"top_hoodie",  cat:"top", name:"Camo Hoodie",   price:75,  color:"#3a4a2a",desc:"Woodland camouflage hoodie",icon:"👕"},
  {id:"top_rain",    cat:"top", name:"Rain Jacket",   price:95,  color:"#1a3a6a",desc:"Waterproof navy jacket",icon:"🌧️"},
  {id:"top_jersey",  cat:"top", name:"Tourney Jersey",price:110, color:"#0a1a4a",desc:"Pro tournament jersey",icon:"🏆"},
  {id:"top_orange",  cat:"top", name:"Hunter Orange", price:80,  color:"#cc4400",desc:"Safety orange — be seen",icon:"🟠"},
  {id:"top_gold",    cat:"top", name:"Gold Jacket",   price:250, color:"#b7950b",desc:"For legendary anglers only",icon:"⭐"},

  {id:"bot_jeans",   cat:"bot", name:"Blue Jeans",    price:0,   color:"#2a4a7a",desc:"Starter jeans",default:true,icon:"👖"},
  {id:"bot_shorts",  cat:"bot", name:"Camo Shorts",   price:40,  color:"#3a4a2a",desc:"Summer camo shorts",icon:"🩳"},
  {id:"bot_waders",  cat:"bot", name:"Chest Waders",  price:100, color:"#2a3a2a",desc:"Full chest waders for wade fishing",icon:"🦺"},
  {id:"bot_overalls",cat:"bot", name:"Bib Overalls",  price:75,  color:"#1a2a4a",desc:"Denim bib overalls",icon:"👖"},

  {id:"boots_sneaker",cat:"boots",name:"Sneakers",    price:0,   color:"#dddddd",desc:"Starter footwear",default:true,icon:"👟"},
  {id:"boots_rubber", cat:"boots",name:"Rubber Boots",price:40,  color:"#1a4a1a",desc:"Green rubber gumboots",icon:"🥾"},
  {id:"boots_wading", cat:"boots",name:"Wading Boots",price:85,  color:"#3a2a1a",desc:"Felt-sole wading boots",icon:"🥾"},
  {id:"boots_winter", cat:"boots",name:"Ice Boots",   price:110, color:"#1a2a5a",desc:"Insulated ice fishing boots",icon:"❄️"},
  {id:"boots_hunting",cat:"boots",name:"Hunt Boots",  price:95,  color:"#2a1a0a",desc:"Waterproof leather hunting boots",icon:"🦌"},

  {id:"rod_bamboo",  cat:"rod", name:"Cane Rod",      price:0,   color:"#8a6a2a",desc:"Starter bamboo cane rod",default:true,icon:"🎋"},
  {id:"rod_spinning",cat:"rod", name:"Spinning Rod",  price:55,  color:"#2a4a6a",desc:"7ft medium spinning combo",icon:"🎣"},
  {id:"rod_fly",     cat:"rod", name:"Fly Rod",       price:85,  color:"#4a2a1a",desc:"9ft 5wt fly rod",icon:"🪰"},
  {id:"rod_baitcast",cat:"rod", name:"Baitcast Rod",  price:110, color:"#1a2a1a",desc:"Tournament baitcast setup",icon:"🎣"},
  {id:"rod_heavy",   cat:"rod", name:"Heavy Rod",     price:140, color:"#4a1a2a",desc:"Heavy action muskie/pike rod",icon:"💪"},
  {id:"rod_ice",     cat:"rod", name:"Ice Rod",       price:60,  color:"#aaddff",desc:"Short ice fishing jigging rod",icon:"❄️"},
  {id:"rod_legend",  cat:"rod", name:"Legend Rod",    price:400, color:"#C4A35A",desc:"Master-crafted carbon fibre",icon:"👑"},
  // ── Fall Fishing Northern Bundle Pack ─────────────────────────────────────
  // Hats
  {id:"hat_autumn_cap",  cat:"hat",  name:"Autumn Guide Cap",   price:75,  color:"#8B3A0A", desc:"Rust & tan trucker — the fall guide look",       icon:"🧢",  bundle:"fall"},
  {id:"hat_heritage",    cat:"hat",  name:"Heritage Beanie",    price:65,  color:"#c0392b", desc:"Rust-red knit beanie with signature pompom",     icon:"🍂",  bundle:"fall"},

  // Tops
  {id:"top_insulated",   cat:"top",  name:"Insulated Hoodie",   price:130, color:"#3a5a2a", desc:"Olive ReelNorth hoodie — warm for cold mornings", icon:"🟢",  bundle:"fall"},
  {id:"top_fleece_vest", cat:"top",  name:"Fleece Vest",        price:110, color:"#8B6914", desc:"Sherpa-lined fleece vest for layering",          icon:"🦺",  bundle:"fall"},
  {id:"top_flannel_jkt", cat:"top",  name:"Flannel Jacket",     price:140, color:"#7B3F00", desc:"Heavy plaid flannel jacket — orange & black",    icon:"🪵",  bundle:"fall"},
  {id:"top_rain_shell",  cat:"top",  name:"Rain Shell Jacket",  price:175, color:"#1a2a3a", desc:"Dark navy waterproof shell with orange trim",    icon:"🌧️", bundle:"fall"},
  {id:"top_north_coat",  cat:"top",  name:"Northern Guide Coat",price:280, color:"#2a1a0a", desc:"Heavy wax canvas coat — the ultimate fall layer", icon:"🏔️", bundle:"fall"},

  // Bottoms
  {id:"bot_wader_pants", cat:"bot",  name:"Wader Pants",        price:95,  color:"#3a4a2a", desc:"Lightweight wader bibs for shore fishing",       icon:"🌿",  bundle:"fall"},
  {id:"bot_cargo",       cat:"bot",  name:"Cargo Pants",        price:70,  color:"#6B4423", desc:"Rugged brown cargo pants with utility pockets",  icon:"👖",  bundle:"fall"},
  {id:"bot_chest_wader", cat:"bot",  name:"Chest Waders",       price:165, color:"#2a3020", desc:"Full chest waders with built-in suspenders",     icon:"🦺",  bundle:"fall"},

  // Boots
  {id:"boots_rubber_tall",cat:"boots",name:"Rubber Boots",      price:85,  color:"#1a2a1a", desc:"Tall dark rubber boots — lake-ready",            icon:"🥾",  bundle:"fall"},
  {id:"boots_leather",   cat:"boots", name:"Leather Boots",     price:145, color:"#5C3317", desc:"Lace-up leather hunting boots — tough & warm",   icon:"🥾",  bundle:"fall"},

];

const ACHIEVEMENTS = [

  {id:"c1",   cat:"Catches", name:"First Cast",        desc:"Log your first catch",              icon:"🎣", coins:5,   check:(c,u)=>c.length>=1},
  {id:"c5",   cat:"Catches", name:"Five Fish",          desc:"Log 5 catches",                    icon:"🐟", coins:8,   check:(c,u)=>c.length>=5},
  {id:"c10",  cat:"Catches", name:"Ten Fish",           desc:"Log 10 catches",                   icon:"🐟", coins:12,  check:(c,u)=>c.length>=10},
  {id:"c25",  cat:"Catches", name:"Quarter Century",    desc:"Log 25 catches",                   icon:"📗", coins:20,  check:(c,u)=>c.length>=25},
  {id:"c50",  cat:"Catches", name:"Half Century",       desc:"Log 50 catches",                   icon:"📘", coins:40,  check:(c,u)=>c.length>=50},
  {id:"c100", cat:"Catches", name:"Century Club",       desc:"Log 100 catches",                  icon:"💯", coins:80,  check:(c,u)=>c.length>=100},
  {id:"c250", cat:"Catches", name:"250 Strong",         desc:"Log 250 catches",                  icon:"🏅", coins:150, check:(c,u)=>c.length>=250},
  {id:"c500", cat:"Catches", name:"Elite Logger",       desc:"Log 500 catches",                  icon:"🌟", coins:300, check:(c,u)=>c.length>=500},
  {id:"c1000",cat:"Catches", name:"Legendary Logger",   desc:"Log 1000 catches",                 icon:"👑", coins:600, check:(c,u)=>c.length>=1000},

  {id:"w5",   cat:"Weight",  name:"Five Pounder",       desc:"Land a 5+ lb fish",                icon:"⚖️", coins:8,   check:(c,u)=>c.some(f=>f.weight>=5)},
  {id:"w10",  cat:"Weight",  name:"Double Digits",      desc:"Land a 10+ lb fish",               icon:"💪", coins:15,  check:(c,u)=>c.some(f=>f.weight>=10)},
  {id:"w20",  cat:"Weight",  name:"Twenty Pound Mark",  desc:"Land a 20+ lb fish",               icon:"🏋️", coins:35,  check:(c,u)=>c.some(f=>f.weight>=20)},
  {id:"w30",  cat:"Weight",  name:"Thirty Pounder",     desc:"Land a 30+ lb fish",               icon:"💥", coins:60,  check:(c,u)=>c.some(f=>f.weight>=30)},
  {id:"w50",  cat:"Weight",  name:"Fifty Pound Giant",  desc:"Land a 50+ lb fish",               icon:"🦕", coins:120, check:(c,u)=>c.some(f=>f.weight>=50)},
  {id:"wt100",cat:"Weight",  name:"100 lbs Club",       desc:"Total catch weight 100+ lbs",      icon:"🏋️", coins:30,  check:(c,u)=>c.reduce((a,f)=>a+f.weight,0)>=100},
  {id:"wt500",cat:"Weight",  name:"500 lbs Logger",     desc:"Total catch weight 500+ lbs",      icon:"🚀", coins:100, check:(c,u)=>c.reduce((a,f)=>a+f.weight,0)>=500},

  {id:"t1",   cat:"Trophy",  name:"Trophy Hunter",      desc:"Land your first trophy fish",       icon:"🏆", coins:25,  check:(c,u)=>c.filter(isTrophy).length>=1},
  {id:"t5",   cat:"Trophy",  name:"Trophy Collection",  desc:"Land 5 trophy fish",               icon:"🖼️", coins:60,  check:(c,u)=>c.filter(isTrophy).length>=5},
  {id:"t15",  cat:"Trophy",  name:"Trophy Room",        desc:"Land 15 trophy fish",              icon:"🏛️", coins:140, check:(c,u)=>c.filter(isTrophy).length>=15},
  {id:"t25",  cat:"Trophy",  name:"Trophy Legend",      desc:"Land 25 trophy fish",              icon:"🌟", coins:250, check:(c,u)=>c.filter(isTrophy).length>=25},

  {id:"sp3",  cat:"Species", name:"Multi-Species",      desc:"Catch 3 different species",         icon:"🌊", coins:12,  check:(c,u)=>spCount(c)>=3},
  {id:"sp5",  cat:"Species", name:"Species Hunter",     desc:"Catch 5 species",                  icon:"📖", coins:20,  check:(c,u)=>spCount(c)>=5},
  {id:"sp10", cat:"Species", name:"Species Collector",  desc:"Catch 10 species",                 icon:"📚", coins:50,  check:(c,u)=>spCount(c)>=10},
  {id:"sp15", cat:"Species", name:"Species Expert",     desc:"Catch 15 species",                 icon:"🔬", coins:100, check:(c,u)=>spCount(c)>=15},
  {id:"sp20", cat:"Species", name:"Species Master",     desc:"Catch 20 species",                 icon:"🌟", coins:200, check:(c,u)=>spCount(c)>=20},

  {id:"muskie",cat:"Rare",   name:"The Legend",         desc:"Land a Muskellunge",               icon:"👑", coins:100, check:(c,u)=>c.some(f=>f.species==="Muskellunge")},
  {id:"tiger", cat:"Rare",   name:"Hybrid Hunter",      desc:"Land a Tiger Muskellunge",         icon:"🐯", coins:80,  check:(c,u)=>c.some(f=>f.species==="Tiger Muskie")},
  {id:"sturge",cat:"Rare",   name:"Living Fossil",      desc:"Land a Lake Sturgeon",             icon:"🦕", coins:120, check:(c,u)=>c.some(f=>f.species==="Lake Sturgeon")},
  {id:"grayling",cat:"Rare", name:"Arctic Soul",        desc:"Land an Arctic Grayling",          icon:"❄️", coins:70,  check:(c,u)=>c.some(f=>f.species==="Arctic Grayling")},

  {id:"loc3", cat:"Explorer",name:"Explorer",           desc:"Fish 3 different locations",        icon:"🗺️", coins:10,  check:(c,u)=>locCount(c)>=3},
  {id:"loc5", cat:"Explorer",name:"Lake Explorer",      desc:"Fish 5 different locations",       icon:"🧭", coins:20,  check:(c,u)=>locCount(c)>=5},
  {id:"loc10",cat:"Explorer",name:"Wandering Angler",   desc:"Fish 10 different locations",      icon:"🌍", coins:40,  check:(c,u)=>locCount(c)>=10},
  {id:"prov3",cat:"Explorer",name:"Province Hopper",    desc:"Fish in 3 provinces",             icon:"🍁", coins:50,  check:(c,u)=>provCount(c)>=3},
  {id:"prov5",cat:"Explorer",name:"Cross-Country",      desc:"Fish in 5 provinces",             icon:"🇨🇦", coins:100, check:(c,u)=>provCount(c)>=5},

  {id:"fly",  cat:"Technique",name:"Fly Fisher",        desc:"Catch a fish on a fly",            icon:"🪰", coins:15,  check:(c,u)=>c.some(f=>f.bait&&f.bait.startsWith("Fly"))},
  {id:"top",  cat:"Technique",name:"Topwater Terror",   desc:"Catch on topwater frog",           icon:"💦", coins:15,  check:(c,u)=>c.some(f=>f.bait==="Topwater Frog")},
  {id:"ice",  cat:"Technique",name:"Ice Angler",        desc:"Log a catch in winter months",     icon:"🧊", coins:25,  check:(c,u)=>c.some(f=>["12","01","02"].includes((f.date||"").slice(5,7)))},
  {id:"night",cat:"Technique",name:"Night Owl",         desc:"Log a catch between 9pm–5am",     icon:"🌙", coins:25,  check:(c,u)=>c.some(f=>f.time&&(f.time>="21:00"||f.time<="05:00"))},
  {id:"dawn", cat:"Technique",name:"Early Bird",        desc:"Log a catch between 5am–7am",     icon:"🌅", coins:20,  check:(c,u)=>c.some(f=>f.time&&f.time>="05:00"&&f.time<="07:00")},

  {id:"photo",cat:"Journal", name:"Photographer",       desc:"Upload a photo with a catch",      icon:"📷", coins:10,  check:(c,u)=>c.some(f=>f.photo)},
  {id:"photo5",cat:"Journal",name:"Photo Album",        desc:"Upload 5 catch photos",            icon:"📸", coins:25,  check:(c,u)=>c.filter(f=>f.photo).length>=5},
  {id:"notes",cat:"Journal", name:"Journal Keeper",     desc:"Write detailed notes on 10 catches",icon:"📝",coins:20,  check:(c,u)=>c.filter(f=>f.notes&&f.notes.length>30).length>=10},

  {id:"shop1",cat:"Shop",    name:"First Purchase",     desc:"Buy your first shop item",         icon:"🛒", coins:5,   check:(c,u)=>(u.owned||[]).length>4},
  {id:"shop5",cat:"Shop",    name:"Tackle Hoarder",     desc:"Own 5 shop items",                 icon:"💼", coins:15,  check:(c,u)=>(u.owned||[]).length>=9},
  {id:"dress",cat:"Shop",    name:"Fully Equipped",     desc:"Wear hat, top, bottoms and boots", icon:"👔", coins:20,  check:(c,u)=>u.avatar&&u.avatar.hat&&u.avatar.top&&u.avatar.bot&&u.avatar.boots},

  {id:"str3", cat:"Streak",  name:"3-Day Streak",       desc:"Log in 3 days in a row",           icon:"🔥", coins:10,  check:(c,u)=>(u.loginStreak||0)>=3},
  {id:"str7", cat:"Streak",  name:"Weekly Warrior",     desc:"Log in 7 days in a row",           icon:"🔥", coins:25,  check:(c,u)=>(u.loginStreak||0)>=7},
  {id:"str14",cat:"Streak",  name:"Two Week Angler",    desc:"Log in 14 days in a row",          icon:"🔥", coins:50,  check:(c,u)=>(u.loginStreak||0)>=14},
  {id:"str30",cat:"Streak",  name:"Monthly Dedication", desc:"Log in 30 days in a row",          icon:"🔥", coins:120, check:(c,u)=>(u.loginStreak||0)>=30},
];

function isTrophy(f){const sp=SPECIES[f.species];return f.trophy||(sp&&f.weight>=sp.minWeightTrophy);}
function spCount(c){return new Set(c.map(f=>f.species)).size;}
function locCount(c){return new Set(c.map(f=>f.location)).size;}
function provCount(c){return new Set(c.map(f=>f.province).filter(Boolean)).size;}

function calcScore(catches){
  let s=0;
  catches.forEach(c=>{
    const sp=SPECIES[c.species];
    s+=20+Math.floor(c.weight*5)+Math.floor(c.length*2);
    if(isTrophy(c)) s+=150;
    if(sp?.rare) s+=100;
    if(c.photo) s+=15;
    if(c.notes&&c.notes.length>20) s+=10;
  });
  s+=spCount(catches)*80;
  s+=locCount(catches)*30;
  s+=provCount(catches)*50;
  return s;
}

function fmtCoins(n){return n>=1000?(n/1000).toFixed(1)+"k":String(n);}
function initials(name){return(name||"?").split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();}

const SKIN_TONES=["#FDDBB4","#F5CBA7","#E8AA7A","#C68642","#8D5524","#4A2912"];
const HAIR_COLORS=["#1a1a1a","#3B2314","#8B4513","#B8860B","#CC4444","#4169E1","#888888","#EEEEEE"];

const DB={
  users:[
    {id:"u1",username:"JakeMorrison",email:"jake@example.com",password:"demo123",
     location:"Winnipeg, MB",province:"MB",bio:"Walleye obsessed. Weekend warrior.",joined:"2024-03-15",
     coins:340,profilePic:null,loginStreak:5,lastLogin:"2025-08-04",
     achievements:["c1","c5","c10","t1","sp3","w10","fly","photo","loc3","str3","muskie"],friends:["u3"],
     owned:["hat_none","hat_cap_blue","hat_trucker","top_tshirt","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_rubber","boots_wading","rod_bamboo","rod_spinning","rod_baitcast"],
     avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_trucker",top:"top_vest",bot:"bot_waders",boots:"boots_wading",rod:"rod_baitcast"}},
    {id:"u2",username:"RiverQueen",email:"river@example.com",password:"demo123",
     location:"Ottawa, ON",province:"ON",bio:"Trout & salmon specialist. Fly only.",joined:"2024-05-10",
     coins:180,profilePic:null,loginStreak:2,lastLogin:"2025-08-03",
     achievements:["c1","c5","t1","sp3","fly","photo","str3"],friends:[],
     owned:["hat_none","hat_bucket","top_tshirt","top_rain","bot_jeans","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],
     avatar:{skin:"#E8AA7A",hair:"#3B2314",hat:"hat_bucket",top:"top_rain",bot:"bot_jeans",boots:"boots_wading",rod:"rod_fly"}},
    {id:"u3",username:"NorthernKing",email:"north@example.com",password:"demo123",
     location:"Thunder Bay, ON",province:"ON",bio:"Pike and Muskie. Trophy or nothing.",joined:"2024-01-20",
     coins:620,profilePic:null,loginStreak:14,lastLogin:"2025-08-04",
     achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","w30","muskie","tiger","sturge","loc3","loc5","str3","str7","str14"],friends:["u1"],
     owned:["hat_none","hat_toque","hat_cowboy","top_tshirt","top_hoodie","top_orange","bot_jeans","bot_overalls","boots_sneaker","boots_rubber","boots_winter","boots_hunting","rod_bamboo","rod_spinning","rod_heavy"],
     avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_cowboy",top:"top_orange",bot:"bot_overalls",boots:"boots_hunting",rod:"rod_heavy"}},
  ],
  catches:{},
  trips:{},
  notifications:{},
};

function mkC(uid,arr){DB.catches[uid]=arr.map((c,i)=>({...c,id:uid+"_"+i,uid}));}

mkC("u1",[
  {species:"Walleye",       weight:7.8, length:24,province:"MB",location:"Lake Winnipeg",   bait:"Jig & Twister",   weather:"☀️ Sunny",       water:"Clear",         date:"2025-07-14",time:"06:30",notes:"Caught at sunrise near the reef. Great walleye session!",photo:null,gear:"7ft medium, 10lb mono"},
  {species:"Northern Pike", weight:11.4,length:35,province:"MB",location:"Lake Manitoba",    bait:"Rapala",          weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-06-22",time:"09:00",notes:"Hit hard on retrieve. Best pike of the season.",photo:null,gear:"Heavy rod, 20lb braid"},
  {species:"Walleye",       weight:8.1, length:24,province:"MB",location:"Red River",        bait:"Live Minnow",     weather:"☁️ Overcast",    water:"Stained",       date:"2025-07-01",time:"17:00",notes:"Good afternoon bite on the main channel.",photo:null,gear:"6.5ft, 8lb mono"},
  {species:"Largemouth Bass",weight:3.8,length:16,province:"MB",location:"Shoal Lake",       bait:"Topwater Frog",   weather:"☀️ Sunny",       water:"Clear",         date:"2025-05-30",time:"07:15",notes:"Topwater bite in the lily pads!",photo:null,gear:"7ft MH, 15lb braid"},
  {species:"Rainbow Trout", weight:3.8, length:19,province:"MB",location:"Whiteshell River", bait:"Fly (Dry)",       weather:"🌫️ Foggy",      water:"Crystal Clear", date:"2025-04-18",time:"06:00",notes:"Early spring hatch, incredible rise.",photo:null,gear:"9ft fly rod, 5wt"},
  {species:"Lake Trout",    weight:9.4, length:28,province:"MB",location:"Clear Lake",       bait:"Spoon",           weather:"⛅ Partly Cloudy",water:"Clear",         date:"2025-05-12",time:"10:00",notes:"Deep troll at 45ft. Incredible fight!",photo:null,gear:"Trolling, 20lb braid"},
  {species:"Yellow Perch",  weight:1.2, length:11,province:"MB",location:"Otter Lake",       bait:"Live Minnow",     weather:"☀️ Sunny",       water:"Clear",         date:"2025-06-15",time:"08:00",notes:"Jumbo perch! New personal best.",photo:null,gear:"Light rod, 6lb mono"},
  {species:"Muskellunge",   weight:18.6,length:44,province:"MB",location:"Lake Manitoba",    bait:"Large Bucktail",  weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-08-04",time:"07:45",notes:"Fish of a lifetime. 45-minute battle!",photo:null,gear:"Heavy muskie rod, 80lb braid"},
  {species:"Brook Trout",   weight:1.8, length:14,province:"MB",location:"Whiteshell River", bait:"Fly (Nymph)",     weather:"☀️ Sunny",       water:"Crystal Clear", date:"2025-03-22",time:"09:30",notes:"Beautiful colours on this one."},
  {species:"Channel Catfish",weight:5.8,length:24,province:"MB",location:"Red River",        bait:"Worm / Night Crawler",weather:"☁️ Overcast",water:"Stained",    date:"2025-06-08",time:"21:30",notes:"Bottom fishing after dark.",photo:null},
  {species:"Sauger",        weight:2.8, length:16,province:"MB",location:"Lake Winnipeg",    bait:"Jig & Twister",   weather:"🌬️ Windy",      water:"Slightly Stained",date:"2025-07-20",time:"16:00"},
  {species:"Goldeye",       weight:1.2, length:11,province:"MB",location:"Red River",        bait:"Fly (Dry)",       weather:"☀️ Sunny",       water:"Stained",       date:"2025-05-05",time:"20:00",notes:"Rare catch. Beautiful golden eye!"},
  {species:"Carp",          weight:10.4,length:30,province:"MB",location:"Lake Manitoba",    bait:"Corn",            weather:"☁️ Overcast",    water:"Slightly Stained",date:"2025-06-30",time:"11:00"},
]);
mkC("u2",[
  {species:"Rainbow Trout", weight:3.2, length:26,province:"ON",location:"Ottawa River",     bait:"Fly (Dry)",       weather:"☀️ Sunny",       water:"Crystal Clear", date:"2025-06-10",time:"07:00",notes:"Perfect drift, perfect take.",photo:null},
  {species:"Brook Trout",   weight:1.6, length:18,province:"ON",location:"Kawarthas",        bait:"Fly (Nymph)",     weather:"⛅ Partly Cloudy",water:"Clear",         date:"2025-05-18",time:"06:30",notes:"My first fly-caught brook trout!",photo:null},
  {species:"Brown Trout",   weight:3.0, length:24,province:"ON",location:"Ottawa River",     bait:"Fly (Nymph)",     weather:"☁️ Overcast",    water:"Clear",         date:"2025-07-02",time:"20:30",notes:"Big brown from the deep pool.",photo:null},
  {species:"Chinook Salmon",weight:11.5,length:44,province:"ON",location:"St. Lawrence River",bait:"Spoon",          weather:"☀️ Sunny",       water:"Clear",         date:"2025-09-15",time:"08:00",notes:"Fall run king salmon!",photo:null},
  {species:"Coho Salmon",   weight:6.0,length:32,province:"ON",location:"St. Lawrence River",bait:"Crankbait",       weather:"⛅ Partly Cloudy",water:"Clear",        date:"2025-09-20",time:"09:00",notes:"Great fight on light gear.",photo:null},
  {species:"Smallmouth Bass",weight:2.6,length:17,province:"ON",location:"Lake Ontario",     bait:"Tube Jig",        weather:"☀️ Sunny",       water:"Clear",         date:"2025-07-25",time:"07:30",notes:"Rocky shoal early morning."},
  {species:"Arctic Grayling",weight:1.5,length:17,province:"ON",location:"French River",     bait:"Fly (Dry)",       weather:"⛅ Partly Cloudy",water:"Crystal Clear", date:"2025-08-12",time:"08:00",notes:"Dream fish. Pure wilderness."},
  {species:"Lake Whitefish", weight:3.2,length:22,province:"ON",location:"Lake Ontario",     bait:"Jig & Twister",   weather:"☁️ Overcast",    water:"Slightly Stained",date:"2025-04-30",time:"10:00"},
]);
mkC("u3",[
  {species:"Northern Pike", weight:9.8,length:46,province:"ON",location:"Lake of the Woods",bait:"Rapala",          weather:"⛅ Partly Cloudy",water:"Clear",         date:"2025-07-08",time:"06:00",notes:"Absolutely slammed it. Trophy pike!",photo:null},
  {species:"Tiger Muskie",weight:13.0,length:52,province:"ON",location:"Lake of the Woods",bait:"Large Bucktail",weather:"☀️ Sunny",      water:"Slightly Stained",date:"2025-08-01",time:"07:00",notes:"Hybrid beast. 50-minute fight.",photo:null},
  {species:"Lake Sturgeon", weight:22.0,length:72,province:"ON",location:"Lake Superior",    bait:"Worm / Night Crawler",weather:"☁️ Overcast", water:"Clear",         date:"2025-06-14",time:"14:00",notes:"Living fossil. Released carefully.",photo:null},
  {species:"Muskellunge",   weight:16.0,length:56,province:"ON",location:"Lake of the Woods",bait:"Large Bucktail",  weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-07-22",time:"06:45",notes:"Personal best muskie. Incredible.",photo:null},
  {species:"Walleye",       weight:9.8, length:27,province:"ON",location:"Lake of the Woods",bait:"Jig & Twister",   weather:"☀️ Sunny",       water:"Clear",         date:"2025-06-30",time:"17:30",notes:"Limit day up north."},
  {species:"Lake Trout",    weight:7.5,length:38,province:"ON",location:"Lake Superior",    bait:"Spoon",           weather:"⛅ Partly Cloudy",water:"Clear",         date:"2025-05-20",time:"09:00",notes:"Big laker from 60ft.",photo:null},
  {species:"Northern Pike", weight:14.4,length:38,province:"YT", location:"Yukon River",      bait:"Spinnerbait",     weather:"☀️ Sunny",       water:"Clear",         date:"2025-07-15",time:"11:00",notes:"Remote lake. Worth every mile."},
  {species:"Burbot",        weight:3.0, length:26,province:"NT", location:"Great Bear Lake",  bait:"Dead Smelt",      weather:"🌫️ Foggy",      water:"Slightly Stained",date:"2025-02-10",time:"13:00",notes:"Ice fishing. Strange but delicious."},
]);

DB.trips["u1"]=[
  {id:"t_u1_1",uid:"u1",title:"Winnipeg Lake Opening Weekend",date:"2025-05-10",province:"MB",location:"Lake Winnipeg",duration:"2 days",companions:"Solo",weather:"☀️ Sunny",water:"Clear",notes:"Best opening weekend in years. Walleye were stacked on the reef. Caught my personal best on day 2 — that 12lb slab at first light.",catchIds:["u1_0","u1_2"],coverPhoto:null,rating:5},
  {id:"t_u1_2",uid:"u1",title:"Red River Night Catfishing",date:"2025-06-08",province:"MB",location:"Red River",duration:"Half day",companions:"With buddy Dave",weather:"☁️ Overcast",water:"Stained",notes:"Incredible night session on the Red. Bottom bouncing chicken liver in the dark. Dave hit a 15 pounder — never heard a grown man scream like that before.",catchIds:["u1_9"],coverPhoto:null,rating:4},
];
DB.trips["u2"]=[];
DB.trips["u3"]=[
  {id:"t_u3_1",uid:"u3",title:"Lake of the Woods Trophy Hunt",date:"2025-07-08",province:"ON",location:"Lake of the Woods",duration:"3 days",companions:"With guide Mike",weather:"⛅ Partly Cloudy",water:"Clear",notes:"Went up specifically for muskie. Burned through a dozen bucktails on day 1. Hit the Tiger on day 2 at dawn — 50 minute battle, shaking hands the whole way. Fish of a lifetime.",catchIds:["u3_0","u3_1","u3_3"],coverPhoto:null,rating:5},
];

DB.notifications["u1"]=[
  {id:"n1",type:"trophy",fromUid:"u3",fromName:"NorthernKing",species:"Tiger Muskie",weight:13.0,date:"2025-08-01",read:false,ts:"2025-08-01T07:15:00"},
  {id:"n2",type:"trophy",fromUid:"u3",fromName:"NorthernKing",species:"Muskellunge",weight:16.0,date:"2025-07-22",read:false,ts:"2025-07-22T06:50:00"},
];
DB.notifications["u2"]=[];
DB.notifications["u3"]=[
  {id:"n3",type:"trophy",fromUid:"u1",fromName:"JakeMorrison",species:"Muskellunge",weight:16.0,date:"2025-08-04",read:false,ts:"2025-08-04T07:50:00"},
];

SPECIES["Lake Whitefish"]={color:"#C8C8A0",rare:false,minTrophy:22,minWeightTrophy:5,legalSize:{AB:30,SK:30,MB:30,ON:30,QC:30,NB:30,NS:30,PEI:30,NL:30,BC:30,YT:30,NT:30,NU:30},spawn:"November–December (under ice, over rocky shoals)",habitat:"Deep, cold lakes; mid-depth during summer",bestBaits:["Small Jig","Worm","Maggot","Grub"],bestLures:["Small Blade Bait","Teardrop Jig","Swedish Pimple"],bestTime:"Ice fishing (December–March), spring open water",diet:"Invertebrates, zooplankton, insect larvae",funFacts:["Canada's most important commercial freshwater fish","A key prey species for Lake Trout and Burbot","Can live 50+ years","Spawns in large aggregations on rocky shoals in late fall"],description:"The Lake Whitefish is an underappreciated gem of Canadian lakes. Clean, cold, and deep — they inhabit the same prime water as Lake Trout.",maxWeight:10,maxLength:28};

const AI_USERS =[{id:"ai_bc1",username:"FraserRiverKing",location:"Chilliwack,BC",province:"BC",bio:"Chinook and steelhead on the Fraser. Nothing else matters.",joined:"2024-02-10",coins:580,loginStreak:9,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","fly","photo","loc3","loc5","prov3"],owned:["hat_none","hat_bucket","top_tshirt","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#C68642",hair:"#3B2314",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_bc2",username:"OkanaganAngler",location:"Kelowna,BC",province:"BC",bio:"Kokanee and rainbow in the Okanagan. Year-round on the water.",joined:"2024-04-22",coins:290,loginStreak:4,achievements:["c1","c5","c10","t1","sp3","fly","photo","loc3","str3"],owned:["hat_none","hat_cap_blue","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_wading","rod_bamboo","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#888888",hat:"hat_cap_blue",top:"top_vest",bot:"bot_jeans",boots:"boots_wading",rod:"rod_spinning"}},{id:"ai_bc3",username:"SteelheadSuzy",location:"Terrace,BC",province:"BC",bio:"Skeena watershed steelhead. Fly fishing purist.",joined:"2024-01-05",coins:820,loginStreak:21,achievements:["c1","c5","c10","c25","t1","t5","t15","sp3","sp5","w10","w20","fly","photo","loc3","loc5","prov3","str3","str7","muskie"],owned:["hat_none","hat_cowboy","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly","rod_baitcast"],avatar:{skin:"#E8AA7A",hair:"#CC4444",hat:"hat_cowboy",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_bc4",username:"KootenayTroutBum",location:"Nelson,BC",province:"BC",bio:"Bull trout and cutthroat in the Kootenays. Remote lakes only.",joined:"2024-06-14",coins:175,loginStreak:2,achievements:["c1","c5","t1","sp3","fly","loc3"],owned:["hat_none","hat_toque","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_fly"}},{id:"ai_bc5",username:"VancouverIslandPro",location:"Campbell River,BC",province:"BC",bio:"Chinook capital of the world. Salmon every day.",joined:"2023-11-30",coins:1100,loginStreak:33,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","sp10","w10","w20","w30","fly","photo","loc3","loc5","loc10","prov3","prov5","str3","str7","str14"],owned:["hat_none","hat_visor","hat_trucker","top_tshirt","top_jersey","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","boots_winter","rod_bamboo","rod_fly","rod_spinning","rod_baitcast","rod_heavy"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_visor",top:"top_jersey",bot:"bot_waders",boots:"boots_wading",rod:"rod_heavy"}},{id:"ai_ab1",username:"BowRiverBob",location:"Calgary,AB",province:"AB",bio:"Bow River brown trout and rainbow. Walk-wade only.",joined:"2024-03-01",coins:440,loginStreak:7,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_cap_red","top_tshirt","top_flannel","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#8B4513",hat:"hat_cap_red",top:"top_flannel",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_ab2",username:"ColdLakeCathy",location:"Cold Lake,AB",province:"AB",bio:"Walleye and pike at Cold Lake. Ice fishing fanatic.",joined:"2024-05-18",coins:310,loginStreak:5,achievements:["c1","c5","c10","t1","sp3","w10","photo","loc3","ice","str3"],owned:["hat_none","hat_toque","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_winter","boots_rubber","rod_bamboo","rod_spinning","rod_ice"],avatar:{skin:"#F5CBA7",hair:"#B8860B",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_ice"}},{id:"ai_ab3",username:"AthabascaAce",location:"Athabasca,AB",province:"AB",bio:"Lake Athabasca pike and lake trout. Northern Alberta forever.",joined:"2023-12-10",coins:720,loginStreak:18,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","sp10","w10","w20","photo","loc3","loc5","prov3","str3","str7","str14"],owned:["hat_none","hat_beanie","hat_cowboy","top_tshirt","top_hoodie","top_orange","bot_jeans","bot_overalls","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_baitcast","rod_heavy"],avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_beanie",top:"top_orange",bot:"bot_overalls",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_ab4",username:"BanffFlyCaster",location:"Banff,AB",province:"AB",bio:"Bow River cutthroat in the Rockies. Catch and release always.",joined:"2024-07-03",coins:190,loginStreak:3,achievements:["c1","c5","t1","sp3","fly","photo"],owned:["hat_none","hat_cap_blue","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#E8AA7A",hair:"#3B2314",hat:"hat_cap_blue",top:"top_vest",bot:"bot_jeans",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_ab5",username:"PigeonLakePete",location:"Wetaskiwin,AB",province:"AB",bio:"Pigeon Lake walleye and perch. Family fishing every weekend.",joined:"2024-04-08",coins:255,loginStreak:6,achievements:["c1","c5","c10","t1","sp3","w5","photo","loc3","str3"],owned:["hat_none","hat_trucker","top_tshirt","top_flannel","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_trucker",top:"top_flannel",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_spinning"}},{id:"ai_sk1",username:"LaRongeWalleye",location:"La Ronge,SK",province:"SK",bio:"Lac La Ronge walleye. Best walleye fishing on earth.",joined:"2024-02-28",coins:510,loginStreak:11,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_cap_blue","hat_toque","top_tshirt","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_rubber","boots_wading","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_cap_blue",top:"top_vest",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_baitcast"}},{id:"ai_sk2",username:"TobinLakeTrophy",location:"Nipawin,SK",province:"SK",bio:"Tobin Lake world-class walleye and pike. Trophy or bust.",joined:"2023-10-15",coins:890,loginStreak:27,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","w10","w20","w30","photo","loc3","loc5","prov3","str3","str7","str14","muskie"],owned:["hat_none","hat_cowboy","hat_toque","top_tshirt","top_orange","top_flannel","bot_jeans","bot_overalls","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_baitcast","rod_heavy","rod_ice"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_cowboy",top:"top_orange",bot:"bot_overalls",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_sk3",username:"ReindeerLakeRandy",location:"Creighton,SK",province:"SK",bio:"Reindeer Lake lake trout and pike. Remote fly-in only.",joined:"2024-01-20",coins:640,loginStreak:14,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","sp10","w10","w20","photo","loc3","loc5","prov3","str3","str7"],owned:["hat_none","hat_beanie","top_tshirt","top_hoodie","top_orange","bot_jeans","bot_waders","boots_sneaker","boots_winter","rod_bamboo","rod_spinning","rod_heavy"],avatar:{skin:"#C68642",hair:"#B8860B",hat:"hat_beanie",top:"top_orange",bot:"bot_jeans",boots:"boots_winter",rod:"rod_heavy"}},{id:"ai_sk4",username:"CandelakeCass",location:"Prince Albert,SK",province:"SK",bio:"Candle Lake perch and walleye. Ice shack queen.",joined:"2024-06-01",coins:195,loginStreak:3,achievements:["c1","c5","t1","sp3","ice","photo"],owned:["hat_none","hat_toque","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_winter","rod_bamboo","rod_ice"],avatar:{skin:"#F5CBA7",hair:"#CC4444",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_ice"}},{id:"ai_sk5",username:"SaskatoonSlinger",location:"Saskatoon,SK",province:"SK",bio:"South Saskatchewan River walleye and sauger.",joined:"2024-05-25",coins:320,loginStreak:5,achievements:["c1","c5","c10","t1","sp3","w10","loc3","str3"],owned:["hat_none","hat_cap_red","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning"],avatar:{skin:"#E8AA7A",hair:"#8B4513",hat:"hat_cap_red",top:"top_vest",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_spinning"}},{id:"ai_mb1",username:"RedRiverRita",location:"Selkirk,MB",province:"MB",bio:"Red River channel cats and sauger. Night fishing specialist.",joined:"2024-01-15",coins:460,loginStreak:8,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","photo","loc3","str3","str7","night"],owned:["hat_none","hat_cap_red","top_tshirt","top_flannel","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#E8AA7A",hair:"#1a1a1a",hat:"hat_cap_red",top:"top_flannel",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_baitcast"}},{id:"ai_mb2",username:"WinnipegosisWayne",location:"Dauphin,MB",province:"MB",bio:"Lake Winnipegosis walleye and pike. Old school angler.",joined:"2023-09-20",coins:750,loginStreak:22,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","w10","w20","photo","loc3","loc5","prov3","str3","str7","str14","ice"],owned:["hat_none","hat_toque","hat_trucker","top_tshirt","top_hoodie","top_orange","bot_jeans","bot_overalls","boots_sneaker","boots_winter","boots_hunting","rod_bamboo","rod_spinning","rod_baitcast","rod_ice","rod_heavy"],avatar:{skin:"#F5CBA7",hair:"#888888",hat:"hat_toque",top:"top_hoodie",bot:"bot_overalls",boots:"boots_winter",rod:"rod_baitcast"}},{id:"ai_mb3",username:"FalconLakeFred",location:"Falcon Lake,MB",province:"MB",bio:"Whiteshell fly fishing for bass and trout.",joined:"2024-04-10",coins:280,loginStreak:4,achievements:["c1","c5","c10","t1","sp3","fly","photo","loc3"],owned:["hat_none","hat_bucket","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#C68642",hair:"#3B2314",hat:"hat_bucket",top:"top_vest",bot:"bot_jeans",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_mb4",username:"NorthernManitobaMax",location:"Thompson,MB",province:"MB",bio:"Remote northern lakes. Pike and lake trout fly-in camps.",joined:"2024-02-14",coins:590,loginStreak:12,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","photo","loc3","loc5","prov3","str3","str7"],owned:["hat_none","hat_beanie","hat_cowboy","top_tshirt","top_hoodie","top_orange","bot_jeans","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_heavy"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_beanie",top:"top_hoodie",bot:"bot_jeans",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_mb5",username:"PelikanLakePaula",location:"Ninette,MB",province:"MB",bio:"Pelican Lake walleye and perch. Weekend warrior.",joined:"2024-07-01",coins:155,loginStreak:2,achievements:["c1","c5","t1","sp3","photo"],owned:["hat_none","hat_cap_blue","top_tshirt","bot_jeans","boots_sneaker","rod_bamboo","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#CC4444",hat:"hat_cap_blue",top:"top_tshirt",bot:"bot_jeans",boots:"boots_sneaker",rod:"rod_spinning"}},{id:"ai_on1",username:"GeorgianBayGary",location:"Parry Sound,ON",province:"ON",bio:"Georgian Bay smallmouth and walleye. Island hopper.",joined:"2024-01-08",coins:670,loginStreak:16,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","sp10","w10","w20","photo","loc3","loc5","prov3","str3","str7","top"],owned:["hat_none","hat_trucker","hat_cap_blue","top_tshirt","top_vest","top_rain","bot_jeans","boots_sneaker","boots_rubber","boots_wading","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#F5CBA7",hair:"#B8860B",hat:"hat_trucker",top:"top_vest",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_baitcast"}},{id:"ai_on2",username:"MuskokaMike",location:"Bracebridge,ON",province:"ON",bio:"Muskoka lakes muskie and walleye. Cottage country legend.",joined:"2023-08-15",coins:940,loginStreak:29,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","sp10","w10","w20","w30","muskie","photo","loc3","loc5","prov3","str3","str7","str14"],owned:["hat_none","hat_cowboy","hat_toque","top_tshirt","top_orange","top_hoodie","bot_jeans","bot_overalls","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_baitcast","rod_heavy"],avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_cowboy",top:"top_orange",bot:"bot_overalls",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_on3",username:"NipissingNick",location:"North Bay,ON",province:"ON",bio:"Lake Nipissing walleye. Guide on weekends.",joined:"2024-03-20",coins:420,loginStreak:8,achievements:["c1","c5","c10","c25","t1","t5","sp3","w10","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_cap_red","hat_toque","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#F5CBA7",hair:"#8B4513",hat:"hat_cap_red",top:"top_vest",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_spinning"}},{id:"ai_on4",username:"TemagamiTina",location:"Temagami,ON",province:"ON",bio:"Temagami lake trout and brook trout. Wilderness camping angler.",joined:"2024-05-05",coins:350,loginStreak:6,achievements:["c1","c5","c10","t1","t5","sp3","sp5","w10","fly","photo","loc3","str3"],owned:["hat_none","hat_bucket","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#E8AA7A",hair:"#CC4444",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_on5",username:"LakeErieEddie",location:"Port Dover,ON",province:"ON",bio:"Lake Erie walleye trolling. Best walleye fishery in the world.",joined:"2024-02-02",coins:530,loginStreak:10,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_cap_blue","top_tshirt","top_jersey","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_cap_blue",top:"top_jersey",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_baitcast"}},{id:"ai_on6",username:"StLawrenceSteve",location:"Brockville,ON",province:"ON",bio:"St. Lawrence River muskie and smallmouth. Current addict.",joined:"2023-11-10",coins:780,loginStreak:20,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","sp10","w10","w20","muskie","tiger","photo","loc3","loc5","prov3","str3","str7"],owned:["hat_none","hat_visor","hat_trucker","top_tshirt","top_jersey","top_hoodie","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_spinning","rod_baitcast","rod_heavy"],avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_visor",top:"top_jersey",bot:"bot_waders",boots:"boots_wading",rod:"rod_heavy"}},{id:"ai_qc1",username:"LacStJeanLuc",location:"Alma,QC",province:"QC",bio:"Lac Saint-Jean ouananiche (landlocked salmon). Quebec proud.",joined:"2024-03-10",coins:480,loginStreak:9,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_cap_blue","top_tshirt","top_vest","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#3B2314",hat:"hat_cap_blue",top:"top_vest",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_qc2",username:"GatineauGuy",location:"Gatineau,QC",province:"QC",bio:"Outaouais River smallmouth and walleye. Francophone angler.",joined:"2024-04-15",coins:310,loginStreak:5,achievements:["c1","c5","c10","t1","sp3","w10","photo","loc3","str3"],owned:["hat_none","hat_trucker","top_tshirt","top_flannel","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning"],avatar:{skin:"#E8AA7A",hair:"#1a1a1a",hat:"hat_trucker",top:"top_flannel",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_spinning"}},{id:"ai_qc3",username:"AssinicaBrook",location:"Chibougamau,QC",province:"QC",bio:"Assinica brook trout. World record territory up here.",joined:"2023-09-05",coins:860,loginStreak:25,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","sp10","w10","w20","w30","fly","photo","loc3","loc5","prov3","str3","str7","str14","grayling"],owned:["hat_none","hat_cowboy","hat_bucket","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","boots_hunting","rod_bamboo","rod_fly","rod_spinning","rod_baitcast"],avatar:{skin:"#C68642",hair:"#B8860B",hat:"hat_cowboy",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_qc4",username:"MagdalenMike",location:"Sept-Îles,QC",province:"QC",bio:"North Shore Atlantic salmon. Fly fishing royalty.",joined:"2024-02-20",coins:590,loginStreak:13,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_bucket","hat_cap_red","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#CC4444",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_qc5",username:"MontremereFisher",location:"Montréal,QC",province:"QC",bio:"St. Lawrence Islands walleye and pike. City angler.",joined:"2024-06-20",coins:200,loginStreak:3,achievements:["c1","c5","t1","sp3","photo","loc3"],owned:["hat_none","hat_cap_blue","top_tshirt","bot_jeans","boots_sneaker","rod_bamboo","rod_spinning"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_cap_blue",top:"top_tshirt",bot:"bot_jeans",boots:"boots_sneaker",rod:"rod_spinning"}},{id:"ai_nb1",username:"MiramichiSalmon",location:"Miramichi,NB",province:"NB",bio:"Miramichi Atlantic salmon. Greatest salmon river on earth.",joined:"2024-01-25",coins:720,loginStreak:19,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","sp10","w10","w20","fly","photo","loc3","loc5","prov3","str3","str7","str14"],owned:["hat_none","hat_bucket","hat_cap_red","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","boots_rubber","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#8B4513",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_nb2",username:"RestigoucheRod",location:"Campbellton,NB",province:"NB",bio:"Restigouche salmon runs. Old money fly fishing.",joined:"2023-10-01",coins:830,loginStreak:24,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","w10","w20","fly","photo","loc3","loc5","prov3","str3","str7"],owned:["hat_none","hat_cowboy","top_tshirt","top_rain","top_vest","top_jersey","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly","rod_spinning","rod_baitcast"],avatar:{skin:"#E8AA7A",hair:"#3B2314",hat:"hat_cowboy",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_nb3",username:"GrandLakeGreta",location:"Fredericton,NB",province:"NB",bio:"Grand Lake smallmouth and chain pickerel. Bass fanatic.",joined:"2024-05-12",coins:240,loginStreak:4,achievements:["c1","c5","c10","t1","sp3","w5","photo","loc3","top"],owned:["hat_none","hat_cap_blue","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#C68642",hair:"#CC4444",hat:"hat_cap_blue",top:"top_vest",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_baitcast"}},{id:"ai_nb4",username:"TobiqueTrevor",location:"Perth-Andover,NB",province:"NB",bio:"Tobique River salmon and trout. Guide in summer.",joined:"2024-03-30",coins:390,loginStreak:7,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","str3","str7"],owned:["hat_none","hat_trucker","top_tshirt","top_rain","top_flannel","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_trucker",top:"top_flannel",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_ns1",username:"MargareeMarcy",location:"Inverness,NS",province:"NS",bio:"Margaree River Atlantic salmon. Cape Breton pride.",joined:"2024-02-05",coins:560,loginStreak:11,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_bucket","hat_cap_red","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#E8AA7A",hair:"#CC4444",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_ns2",username:"BrasdOrBass",location:"Sydney,NS",province:"NS",bio:"Bras d'Or Lake smallmouth. Nova Scotia's hidden gem.",joined:"2024-04-18",coins:290,loginStreak:5,achievements:["c1","c5","c10","t1","sp3","w10","photo","loc3","str3"],owned:["hat_none","hat_cap_blue","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning","rod_baitcast"],avatar:{skin:"#F5CBA7",hair:"#B8860B",hat:"hat_cap_blue",top:"top_vest",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_baitcast"}},{id:"ai_ns3",username:"ShubenacadieShawn",location:"Truro,NS",province:"NS",bio:"Shubenacadie River striped bass. Tidal river fishing.",joined:"2024-06-08",coins:175,loginStreak:2,achievements:["c1","c5","t1","sp3","photo"],owned:["hat_none","hat_cap_red","top_tshirt","bot_jeans","boots_sneaker","rod_bamboo","rod_spinning"],avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_cap_red",top:"top_tshirt",bot:"bot_jeans",boots:"boots_sneaker",rod:"rod_spinning"}},{id:"ai_ns4",username:"KejiLakeKen",location:"Annapolis Royal,NS",province:"NS",bio:"Kejimkujik wilderness brook trout. Leave no trace angler.",joined:"2024-03-14",coins:340,loginStreak:6,achievements:["c1","c5","c10","t1","sp3","w5","fly","photo","loc3","str3"],owned:["hat_none","hat_bucket","top_tshirt","top_vest","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#3B2314",hat:"hat_bucket",top:"top_vest",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_pei1",username:"WinterRiverWendy",location:"Charlottetown,PEI",province:"PEI",bio:"PEI rivers for brook trout and Atlantic salmon. Island life.",joined:"2024-04-01",coins:320,loginStreak:6,achievements:["c1","c5","c10","t1","sp3","w5","fly","photo","loc3","str3"],owned:["hat_none","hat_bucket","top_tshirt","top_vest","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#E8AA7A",hair:"#CC4444",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_pei2",username:"DunkRiverDave",location:"Summerside,PEI",province:"PEI",bio:"Dunk River fly fishing. PEI's best kept secret.",joined:"2024-05-20",coins:195,loginStreak:3,achievements:["c1","c5","t1","sp3","fly","photo"],owned:["hat_none","hat_cap_blue","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#8B4513",hat:"hat_cap_blue",top:"top_vest",bot:"bot_jeans",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_pei3",username:"MontagueMartin",location:"Montague,PEI",province:"PEI",bio:"Eastern PEI sea-run brook trout. Tidal creeks specialist.",joined:"2024-03-05",coins:255,loginStreak:4,achievements:["c1","c5","c10","t1","sp3","w5","photo","loc3"],owned:["hat_none","hat_cap_red","top_tshirt","top_flannel","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_spinning"],avatar:{skin:"#C68642",hair:"#3B2314",hat:"hat_cap_red",top:"top_flannel",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_spinning"}},{id:"ai_pei4",username:"NorthShoreNorma",location:"Tignish,PEI",province:"PEI",bio:"North Shore PEI mackerel jigging and trout streams.",joined:"2024-06-15",coins:140,loginStreak:2,achievements:["c1","c5","t1","sp3"],owned:["hat_none","hat_cap_blue","top_tshirt","bot_jeans","boots_sneaker","rod_bamboo","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#B8860B",hat:"hat_cap_blue",top:"top_tshirt",bot:"bot_jeans",boots:"boots_sneaker",rod:"rod_spinning"}},{id:"ai_nl1",username:"GanderRiverGord",location:"Gander,NL",province:"NL",bio:"Gander River Atlantic salmon. Newfoundland proud.",joined:"2024-02-12",coins:510,loginStreak:10,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","loc5","str3","str7"],owned:["hat_none","hat_bucket","hat_cap_blue","top_tshirt","top_rain","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","boots_rubber","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_bucket",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_nl2",username:"HumberRiverHank",location:"Corner Brook,NL",province:"NL",bio:"Humber River salmon. Western Newfoundland is heaven.",joined:"2024-04-08",coins:390,loginStreak:7,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","fly","photo","loc3","str3","str7"],owned:["hat_none","hat_cap_red","top_tshirt","top_rain","top_flannel","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#C68642",hair:"#8B4513",hat:"hat_cap_red",top:"top_flannel",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_nl3",username:"LabradorLakeTrout",location:"Labrador City,NL",province:"NL",bio:"Labrador wilderness lake trout. Fly-in camp every summer.",joined:"2023-11-20",coins:870,loginStreak:26,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","sp3","sp5","sp10","w10","w20","w30","photo","loc3","loc5","prov3","str3","str7","str14","grayling"],owned:["hat_none","hat_cowboy","hat_beanie","top_tshirt","top_hoodie","top_orange","bot_jeans","bot_overalls","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_baitcast","rod_heavy"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_beanie",top:"top_hoodie",bot:"bot_overalls",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_nl4",username:"GrandLakeNL",location:"Deer Lake,NL",province:"NL",bio:"Grand Lake Newfoundland. Brook trout and ouananiche.",joined:"2024-05-01",coins:260,loginStreak:4,achievements:["c1","c5","c10","t1","sp3","w5","fly","photo","loc3"],owned:["hat_none","hat_bucket","top_tshirt","top_vest","bot_jeans","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#E8AA7A",hair:"#3B2314",hat:"hat_bucket",top:"top_vest",bot:"bot_jeans",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_nl5",username:"PortlandCreekPat",location:"Port Saunders,NL",province:"NL",bio:"Portland Creek Atlantic salmon. Remote northwest coast.",joined:"2024-06-22",coins:180,loginStreak:3,achievements:["c1","c5","t1","sp3","fly","photo"],owned:["hat_none","hat_toque","top_tshirt","top_rain","bot_jeans","boots_sneaker","boots_rubber","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#888888",hat:"hat_toque",top:"top_rain",bot:"bot_jeans",boots:"boots_rubber",rod:"rod_fly"}},{id:"ai_yt1",username:"YukonRiverYuri",location:"Whitehorse,YT",province:"YT",bio:"Yukon River king salmon and grayling. True wilderness.",joined:"2024-01-10",coins:690,loginStreak:17,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","fly","photo","loc3","loc5","prov3","str3","str7","grayling"],owned:["hat_none","hat_toque","hat_beanie","top_tshirt","top_hoodie","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","boots_winter","rod_bamboo","rod_fly","rod_spinning"],avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_toque",top:"top_hoodie",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_yt2",username:"KluaneLakeTrout",location:"Haines Junction,YT",province:"YT",bio:"Kluane lake trout and grayling. St. Elias wilderness.",joined:"2024-03-25",coins:430,loginStreak:8,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","photo","loc3","str3","str7"],owned:["hat_none","hat_cowboy","hat_beanie","top_tshirt","top_hoodie","top_orange","bot_jeans","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_heavy"],avatar:{skin:"#8D5524",hair:"#B8860B",hat:"hat_cowboy",top:"top_hoodie",bot:"bot_jeans",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_yt3",username:"BigSalmonBeth",location:"Carmacks,YT",province:"YT",bio:"Big Salmon River fly fishing. Yukon's hidden gem.",joined:"2024-05-10",coins:270,loginStreak:4,achievements:["c1","c5","c10","t1","sp3","fly","photo","loc3","grayling"],owned:["hat_none","hat_bucket","top_tshirt","top_vest","bot_jeans","bot_waders","boots_sneaker","boots_wading","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#CC4444",hat:"hat_bucket",top:"top_vest",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_yt4",username:"TeslinTed",location:"Teslin,YT",province:"YT",bio:"Teslin Lake lake trout and northern pike. First Nations heritage angler.",joined:"2024-04-14",coins:195,loginStreak:3,achievements:["c1","c5","t1","sp3","w5","photo"],owned:["hat_none","hat_toque","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_winter","rod_bamboo","rod_spinning"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_spinning"}},{id:"ai_nt1",username:"GreatBearBruno",location:"Deline,NT",province:"NT",bio:"Great Bear Lake lake trout. World record waters.",joined:"2023-08-01",coins:1050,loginStreak:35,achievements:["c1","c5","c10","c25","c50","t1","t5","t15","t25","sp3","sp5","sp10","w10","w20","w30","w50","photo","loc3","loc5","prov3","prov5","str3","str7","str14","str30","grayling"],owned:["hat_none","hat_cowboy","hat_toque","hat_visor","top_tshirt","top_hoodie","top_orange","top_jersey","bot_jeans","bot_overalls","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_baitcast","rod_heavy","rod_ice"],avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_visor",top:"top_jersey",bot:"bot_overalls",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_nt2",username:"MackenzieRiverMac",location:"Fort Simpson,NT",province:"NT",bio:"Mackenzie River connie and goldeye. Living off the land.",joined:"2024-02-20",coins:490,loginStreak:9,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","photo","loc3","prov3","str3","str7"],owned:["hat_none","hat_beanie","hat_toque","top_tshirt","top_hoodie","top_orange","bot_jeans","boots_sneaker","boots_hunting","boots_winter","rod_bamboo","rod_spinning","rod_heavy"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_beanie",top:"top_hoodie",bot:"bot_jeans",boots:"boots_hunting",rod:"rod_spinning"}},{id:"ai_nt3",username:"YellowknifeYvonne",location:"Yellowknife,NT",province:"NT",bio:"Great Slave Lake walleye and lake trout. NWT born and raised.",joined:"2024-03-15",coins:370,loginStreak:6,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","photo","loc3","str3","str7","ice"],owned:["hat_none","hat_toque","hat_cap_blue","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_winter","rod_bamboo","rod_spinning","rod_ice"],avatar:{skin:"#F5CBA7",hair:"#B8860B",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_ice"}},{id:"ai_nt4",username:"TaltstonTrophy",location:"Fort Smith,NT",province:"NT",bio:"Taltson River lake trout. Remote NWT wilderness.",joined:"2024-04-20",coins:290,loginStreak:5,achievements:["c1","c5","c10","t1","t5","sp3","w10","photo","loc3","str3"],owned:["hat_none","hat_cowboy","top_tshirt","top_orange","bot_jeans","boots_sneaker","boots_hunting","rod_bamboo","rod_spinning","rod_heavy"],avatar:{skin:"#C68642",hair:"#8B4513",hat:"hat_cowboy",top:"top_orange",bot:"bot_jeans",boots:"boots_hunting",rod:"rod_heavy"}},{id:"ai_nu1",username:"BakerLakeBarry",location:"Baker Lake,NU",province:"NU",bio:"Baker Lake arctic char and lake trout. End of the road fishing.",joined:"2024-01-30",coins:610,loginStreak:13,achievements:["c1","c5","c10","c25","t1","t5","sp3","sp5","w10","w20","photo","loc3","prov3","str3","str7","grayling"],owned:["hat_none","hat_toque","hat_beanie","top_tshirt","top_hoodie","top_rain","bot_jeans","boots_sneaker","boots_winter","rod_bamboo","rod_spinning","rod_heavy"],avatar:{skin:"#8D5524",hair:"#1a1a1a",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_spinning"}},{id:"ai_nu2",username:"TheronRiverThea",location:"Kugluktuk,NU",province:"NU",bio:"Thelon River grayling and char. True Arctic wilderness.",joined:"2024-03-08",coins:380,loginStreak:6,achievements:["c1","c5","c10","t1","sp3","w10","fly","photo","loc3","grayling"],owned:["hat_none","hat_toque","top_tshirt","top_hoodie","top_rain","bot_jeans","bot_waders","boots_sneaker","boots_wading","boots_winter","rod_bamboo","rod_fly"],avatar:{skin:"#F5CBA7",hair:"#CC4444",hat:"hat_toque",top:"top_rain",bot:"bot_waders",boots:"boots_wading",rod:"rod_fly"}},{id:"ai_nu3",username:"IqaluitIce",location:"Iqaluit,NU",province:"NU",bio:"Frobisher Bay arctic char. Ice road angler.",joined:"2024-05-15",coins:220,loginStreak:3,achievements:["c1","c5","t1","sp3","ice","photo"],owned:["hat_none","hat_toque","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_winter","rod_bamboo","rod_ice"],avatar:{skin:"#C68642",hair:"#1a1a1a",hat:"hat_toque",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_ice"}},{id:"ai_nu4",username:"RankinRandy",location:"Rankin Inlet,NU",province:"NU",bio:"Kivalliq region arctic char. Living the northern dream.",joined:"2024-04-28",coins:165,loginStreak:2,achievements:["c1","c5","t1","sp3"],owned:["hat_none","hat_beanie","top_tshirt","top_hoodie","bot_jeans","boots_sneaker","boots_winter","rod_bamboo","rod_spinning"],avatar:{skin:"#8D5524",hair:"#B8860B",hat:"hat_beanie",top:"top_hoodie",bot:"bot_jeans",boots:"boots_winter",rod:"rod_spinning"}},];  AI_USERS.forEach(u => { u.isAI = true; u.email = u.id + "@reelnorth.ai"; u.password = "ai_locked"; u.lastLogin = "2025-08-04"; u.friends =[]; u.profilePic = null; u.trips =[]; });  const AI_CATCHES = {  "ai_bc1":[{species:"Chinook Salmon",weight:14.2,length:40,province:"BC",location:"Fraser River",bait:"Herring",weather:"☀️ Sunny",water:"Clear",date:"2025-07-28",time:"06:15",notes:"Peak summer run. Great morning."},{species:"Chinook Salmon",weight:11.8,length:37,province:"BC",location:"Fraser River",bait:"Flasher + Hoochie",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-22",time:"06:00"},{species:"Chinook Salmon",weight:9.4,length:34,province:"BC",location:"Harrison Lake",bait:"Herring",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-07-15",time:"07:00"},{species:"Coho Salmon",weight:7.2,length:30,province:"BC",location:"Harrison Lake",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-10",time:"08:00",notes:"Fall coho starting to show."},{species:"Chinook Salmon",weight:13.6,length:39,province:"BC",location:"Fraser River",bait:"Roe Bag / Spawn",weather:"☀️ Sunny",water:"Clear",date:"2025-07-08",time:"05:45"},{species:"Chinook Salmon",weight:10.8,length:36,province:"BC",location:"Chilko River",bait:"Herring",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-08-05",time:"06:30"},],"ai_bc2":[{species:"Rainbow Trout",weight:4.2,length:20,province:"BC",location:"Okanagan Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-06-08",time:"07:00",notes:"Kokanee were everywhere. Found a nice rainbow."},{species:"Rainbow Trout",weight:3.6,length:18,province:"BC",location:"Okanagan Lake",bait:"Inline Spinner",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-05-14",time:"08:30"},{species:"Rainbow Trout",weight:5.1,length:22,province:"BC",location:"Shuswap Lake",bait:"Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-07-02",time:"06:30"},{species:"Rainbow Trout",weight:3.8,length:19,province:"BC",location:"Okanagan Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"07:00"},],"ai_bc3":[{species:"Rainbow Trout",weight:4.8,length:21,province:"BC",location:"Skeena River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-01",time:"06:00",notes:"Skeena steelhead season. Electric bite."},{species:"Rainbow Trout",weight:5.6,length:23,province:"BC",location:"Babine River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-05",time:"07:30"},{species:"Chinook Salmon",weight:14.2,length:40,province:"BC",location:"Fraser River",bait:"Herring",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"05:30",notes:"Big spring. Great fight."},{species:"Rainbow Trout",weight:3.8,length:19,province:"BC",location:"Chilko River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-07-08",time:"07:00"},{species:"Rainbow Trout",weight:4.2,length:20,province:"BC",location:"Cowichan River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-08-10",time:"06:30"},{species:"Rainbow Trout",weight:5.2,length:22,province:"BC",location:"Dean River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-18",time:"08:00"},{species:"Coho Salmon",weight:7.4,length:30,province:"BC",location:"Cowichan River",bait:"Spoon",weather:"☁️ Overcast",water:"Clear",date:"2025-09-22",time:"07:00"},{species:"Rainbow Trout",weight:4.6,length:21,province:"BC",location:"Skeena River",bait:"Fly (Nymph)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-09-10",time:"07:30"},{species:"Rainbow Trout",weight:3.4,length:18,province:"BC",location:"Stamp River",bait:"Roe Bag / Spawn",weather:"☁️ Overcast",water:"Clear",date:"2025-03-20",time:"08:00"},],"ai_bc4":[{species:"Brook Trout",weight:1.8,length:13,province:"BC",location:"Kootenay Lake",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-06-20",time:"07:00",notes:"Perfect evening rise."},{species:"Brook Trout",weight:2.2,length:14,province:"BC",location:"Stave Lake",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-02",time:"07:30"},{species:"Brook Trout",weight:1.6,length:13,province:"BC",location:"Powell Lake",bait:"Fly (Nymph)",weather:"☁️ Overcast",water:"Clear",date:"2025-08-10",time:"08:00"},],"ai_bc5":[{species:"Chinook Salmon",weight:14.8,length:40,province:"BC",location:"Campbell River",bait:"Herring",weather:"☀️ Sunny",water:"Clear",date:"2025-07-14",time:"05:00",notes:"Tyee-class water. Electric morning."},{species:"Chinook Salmon",weight:13.4,length:39,province:"BC",location:"Fraser River",bait:"Flasher + Hoochie",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-22",time:"06:00"},{species:"Coho Salmon",weight:7.8,length:31,province:"BC",location:"Cowichan River",bait:"Spoon",weather:"☁️ Overcast",water:"Clear",date:"2025-09-18",time:"07:30"},{species:"Chinook Salmon",weight:12.4,length:38,province:"BC",location:"Pitt Lake",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-07-05",time:"05:30"},{species:"Chinook Salmon",weight:14.4,length:40,province:"BC",location:"Campbell River",bait:"Herring",weather:"☀️ Sunny",water:"Clear",date:"2025-08-01",time:"05:30"},{species:"Coho Salmon",weight:8.6,length:32,province:"BC",location:"Adams River",bait:"Small Pink Fly",weather:"☀️ Sunny",water:"Clear",date:"2025-10-02",time:"09:00",notes:"Adams River peak run."},{species:"Chinook Salmon",weight:13.8,length:39,province:"BC",location:"Harrison Lake",bait:"Diver + Bait",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-30",time:"06:00"},{species:"Chinook Salmon",weight:11.6,length:37,province:"BC",location:"Campbell River",bait:"Herring",weather:"☀️ Sunny",water:"Clear",date:"2025-07-28",time:"06:00"},],"ai_ab1":[{species:"Brown Trout",weight:3.8,length:20,province:"AB",location:"Bow River",bait:"Fly (Nymph)",weather:"☀️ Sunny",water:"Clear",date:"2025-06-15",time:"20:30",notes:"Evening hatch. Big brown from the Inglewood hole."},{species:"Brown Trout",weight:2.8,length:17,province:"AB",location:"Bow River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-08",time:"07:00"},{species:"Brown Trout",weight:4.2,length:21,province:"AB",location:"Bow River",bait:"Fly (Nymph)",weather:"☁️ Overcast",water:"Clear",date:"2025-06-28",time:"07:30",notes:"Best fish of the year on a nymph."},{species:"Brown Trout",weight:3.2,length:19,province:"AB",location:"Crowsnest River",bait:"Fly (Nymph)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"08:00"},{species:"Brown Trout",weight:2.6,length:16,province:"AB",location:"Bow River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-04",time:"09:00"},],"ai_ab2":[{species:"Walleye",weight:7.4,length:23,province:"AB",location:"Cold Lake",bait:"Jig & Twister",weather:"☁️ Overcast",water:"Clear",date:"2025-07-10",time:"06:00",notes:"Evening bite on the main reef."},{species:"Walleye",weight:6.8,length:22,province:"AB",location:"Cold Lake",bait:"Blade Bait",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-25",time:"17:00"},{species:"Walleye",weight:8.2,length:24,province:"AB",location:"Cold Lake",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-08",time:"06:30"},{species:"Yellow Perch",weight:1.1,length:10,province:"AB",location:"Cold Lake",bait:"Live Minnow",weather:"❄️ Cold/Snowy",water:"Clear",date:"2025-01-15",time:"11:00",notes:"Ice fishing. Lots of perch today."},],"ai_ab3":[{species:"Northern Pike",weight:11.4,length:33,province:"AB",location:"Lesser Slave Lake",bait:"Spinnerbait",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-08",time:"07:00"},{species:"Northern Pike",weight:10.8,length:32,province:"AB",location:"Lesser Slave Lake",bait:"Rapala",weather:"☀️ Sunny",water:"Clear",date:"2025-07-04",time:"07:30"},{species:"Walleye",weight:7.8,length:23,province:"AB",location:"Lac La Biche",bait:"Jig & Twister",weather:"☁️ Overcast",water:"Clear",date:"2025-07-18",time:"06:30"},{species:"Northern Pike",weight:12.2,length:35,province:"AB",location:"Wabamun Lake",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-05-28",time:"07:30"},{species:"Walleye",weight:6.8,length:22,province:"AB",location:"Lac La Biche",bait:"Live Minnow",weather:"☀️ Sunny",water:"Clear",date:"2025-07-05",time:"05:45"},{species:"Northern Pike",weight:11.8,length:34,province:"AB",location:"Lake Athabasca",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-12",time:"09:00",notes:"Remote fly-in. First cast."},],"ai_ab4":[{species:"Rainbow Trout",weight:3.4,length:18,province:"AB",location:"Bow River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-06-18",time:"08:00"},{species:"Rainbow Trout",weight:2.8,length:16,province:"AB",location:"Ghost Lake Reservoir",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-02",time:"07:30"},{species:"Rainbow Trout",weight:3.8,length:19,province:"AB",location:"Bow River",bait:"Fly (Nymph)",weather:"☁️ Overcast",water:"Clear",date:"2025-08-10",time:"20:00",notes:"Evening PMD hatch."},],"ai_ab5":[{species:"Walleye",weight:6.8,length:22,province:"AB",location:"Pigeon Lake",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-20",time:"06:30"},{species:"Walleye",weight:7.2,length:23,province:"AB",location:"Gull Lake",bait:"Live Minnow",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-08-05",time:"17:30"},{species:"Walleye",weight:5.8,length:21,province:"AB",location:"Pigeon Lake",bait:"Jig & Twister",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-28",time:"06:00"},{species:"Yellow Perch",weight:1.1,length:10,province:"AB",location:"Pigeon Lake",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-28",time:"08:00",notes:"Kids caught limits. Best day ever."},],"ai_sk1":[{species:"Walleye",weight:7.8,length:23,province:"SK",location:"Lac La Ronge",bait:"Jig & Twister",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-14",time:"06:00",notes:"Rocky point at dawn. Limit in two hours."},{species:"Walleye",weight:8.4,length:24,province:"SK",location:"Lac La Ronge",bait:"Live Minnow",weather:"☀️ Sunny",water:"Clear",date:"2025-06-22",time:"17:00"},{species:"Northern Pike",weight:11.8,length:34,province:"SK",location:"Reindeer Lake",bait:"Large Bucktail",weather:"☁️ Overcast",water:"Clear",date:"2025-07-04",time:"07:30"},{species:"Walleye",weight:6.8,length:22,province:"SK",location:"Anglin Lake",bait:"Blade Bait",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-08-08",time:"06:30"},{species:"Walleye",weight:9.2,length:25,province:"SK",location:"Lac La Ronge",bait:"Jig & Twister",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-22",time:"06:00"},],"ai_sk2":[{species:"Walleye",weight:8.4,length:24,province:"SK",location:"Tobin Lake",bait:"Jig & Twister",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-07-18",time:"06:00",notes:"World-class Tobin walleye. Incredible fishery."},{species:"Walleye",weight:9.2,length:25,province:"SK",location:"Tobin Lake",bait:"Rapala",weather:"☀️ Sunny",water:"Clear",date:"2025-08-02",time:"17:30"},{species:"Northern Pike",weight:11.8,length:34,province:"SK",location:"Tobin Lake",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-10",time:"07:30",notes:"Biggest pike of the season."},{species:"Walleye",weight:7.6,length:23,province:"SK",location:"Last Mountain Lake",bait:"Lindy Rig",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-08",time:"06:00"},{species:"Walleye",weight:9.6,length:26,province:"SK",location:"Tobin Lake",bait:"Blade Bait",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-05",time:"06:30"},{species:"Northern Pike",weight:12.4,length:35,province:"SK",location:"Reindeer Lake",bait:"Large Sucker",weather:"☀️ Sunny",water:"Clear",date:"2025-07-28",time:"08:00"},{species:"Walleye",weight:8.8,length:24,province:"SK",location:"Tobin Lake",bait:"Jig & Twister",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-07-25",time:"06:00"},{species:"Walleye",weight:7.4,length:23,province:"SK",location:"Tobin Lake",bait:"Live Minnow",weather:"☀️ Sunny",water:"Clear",date:"2025-08-12",time:"17:00"},{species:"Walleye",weight:8.2,length:24,province:"SK",location:"Tobin Lake",bait:"Blade Bait",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-15",time:"06:30"},{species:"Northern Pike",weight:10.8,length:32,province:"SK",location:"Tobin Lake",bait:"Rapala",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-06-28",time:"07:30"},],"ai_sk3":[{species:"Lake Trout",weight:9.2,length:28,province:"SK",location:"Reindeer Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"08:00",notes:"Fly-in camp. Found them at 80 feet."},{species:"Lake Trout",weight:8.6,length:27,province:"SK",location:"Murray Lake",bait:"Large Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-06-15",time:"09:00"},{species:"Lake Trout",weight:9.8,length:29,province:"SK",location:"Reindeer Lake",bait:"Tube Jig",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-05",time:"10:00"},{species:"Northern Pike",weight:10.4,length:31,province:"SK",location:"Cowan Lake",bait:"Spinnerbait",weather:"☀️ Sunny",water:"Clear",date:"2025-06-28",time:"07:30"},{species:"Lake Trout",weight:8.2,length:26,province:"SK",location:"Reindeer Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-28",time:"09:30"},],"ai_sk4":[{species:"Yellow Perch",weight:1.1,length:10,province:"SK",location:"Candle Lake",bait:"Small Jig",weather:"❄️ Cold/Snowy",water:"Clear",date:"2025-01-20",time:"11:00"},{species:"Yellow Perch",weight:1.2,length:10,province:"SK",location:"Candle Lake",bait:"Small Jig",weather:"❄️ Cold/Snowy",water:"Clear",date:"2025-02-05",time:"11:30"},{species:"Walleye",weight:6.4,length:21,province:"SK",location:"Candle Lake",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-12",time:"18:00"},],"ai_sk5":[{species:"Walleye",weight:7.2,length:23,province:"SK",location:"Last Mountain Lake",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-16",time:"17:30"},{species:"Walleye",weight:8.4,length:24,province:"SK",location:"Katepwa Lake",bait:"Live Minnow",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-28",time:"06:00"},{species:"Walleye",weight:6.8,length:22,province:"SK",location:"Last Mountain Lake",bait:"Blade Bait",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-08-10",time:"17:00"},{species:"Northern Pike",weight:11.4,length:33,province:"SK",location:"Narrow Hills",bait:"Large Bucktail",weather:"☁️ Overcast",water:"Clear",date:"2025-06-18",time:"07:30"},],"ai_mb1":[{species:"Channel Catfish",weight:5.8,length:24,province:"MB",location:"Red River",bait:"Chicken Liver",weather:"☁️ Overcast",water:"Stained",date:"2025-07-10",time:"22:00",notes:"Night bite on the Red. Catfish were stacked."},{species:"Channel Catfish",weight:5.2,length:22,province:"MB",location:"Red River",bait:"Cut Bait",weather:"🌧️ Light Rain",water:"Stained",date:"2025-08-02",time:"21:00"},{species:"Channel Catfish",weight:6.4,length:25,province:"MB",location:"Red River",bait:"Chicken Liver",weather:"☁️ Overcast",water:"Stained",date:"2025-09-08",time:"20:30"},{species:"Walleye",weight:8.2,length:24,province:"MB",location:"Lake Winnipeg",bait:"Lindy Rig",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-22",time:"17:00"},{species:"Channel Catfish",weight:5.6,length:23,province:"MB",location:"Red River",bait:"Stink Bait",weather:"☁️ Overcast",water:"Stained",date:"2025-07-28",time:"21:30"},],"ai_mb2":[{species:"Walleye",weight:8.8,length:24,province:"MB",location:"Lake Winnipegosis",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-16",time:"06:00",notes:"Windy point bite. Classic big water walleye."},{species:"Walleye",weight:7.6,length:23,province:"MB",location:"Lake Winnipegosis",bait:"Live Minnow",weather:"☀️ Sunny",water:"Clear",date:"2025-08-14",time:"17:30"},{species:"Northern Pike",weight:12.4,length:35,province:"MB",location:"Lake Manitoba",bait:"Rapala",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-08",time:"07:30"},{species:"Walleye",weight:9.4,length:25,province:"MB",location:"Lake Winnipeg",bait:"Blade Bait",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-30",time:"06:00"},{species:"Walleye",weight:8.2,length:24,province:"MB",location:"Lake Winnipegosis",bait:"Jig & Twister",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-10",time:"06:00"},{species:"Northern Pike",weight:11.8,length:34,province:"MB",location:"Dauphin Lake",bait:"Large Bucktail",weather:"☁️ Overcast",water:"Clear",date:"2025-05-22",time:"08:00"},],"ai_mb3":[{species:"Smallmouth Bass",weight:2.8,length:14,province:"MB",location:"Whiteshell River",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-07-04",time:"07:30",notes:"Rocky shoal bass. Great summer morning."},{species:"Smallmouth Bass",weight:3.2,length:15,province:"MB",location:"Winnipeg River",bait:"Drop Shot",weather:"☁️ Overcast",water:"Clear",date:"2025-08-06",time:"07:00"},{species:"Smallmouth Bass",weight:2.6,length:14,province:"MB",location:"Whiteshell River",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"08:00"},{species:"Smallmouth Bass",weight:3.0,length:15,province:"MB",location:"Falcon Lake",bait:"Ned Rig",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-20",time:"08:00"},],"ai_mb4":[{species:"Northern Pike",weight:11.8,length:34,province:"MB",location:"Waskaiowaka Lake",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-18",time:"07:00",notes:"Remote fly-in. Untouched water."},{species:"Northern Pike",weight:12.4,length:35,province:"MB",location:"Waskaiowaka Lake",bait:"Spinnerbait",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"06:30"},{species:"Lake Trout",weight:8.8,length:27,province:"MB",location:"Otter Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-25",time:"08:00",notes:"Remote camp. First cast produced."},{species:"Northern Pike",weight:11.2,length:33,province:"MB",location:"Waskaiowaka Lake",bait:"Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-07-28",time:"07:30"},{species:"Walleye",weight:6.8,length:22,province:"MB",location:"Shoal Lake",bait:"Jig & Twister",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-06-25",time:"06:00"},],"ai_mb5":[{species:"Walleye",weight:6.4,length:21,province:"MB",location:"Pelican Lake",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Clear",date:"2025-07-15",time:"06:30"},{species:"Walleye",weight:5.8,length:20,province:"MB",location:"Pelican Lake",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-22",time:"17:00"},{species:"Walleye",weight:7.2,length:23,province:"MB",location:"Lake Manitoba",bait:"Jig & Twister",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-06-14",time:"08:30"},],"ai_on1":[{species:"Smallmouth Bass",weight:2.8,length:14,province:"ON",location:"Georgian Bay",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-07-12",time:"07:00",notes:"Rocky island smallmouth. Georgian Bay at its finest."},{species:"Walleye",weight:7.6,length:23,province:"ON",location:"Georgian Bay",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-06-18",time:"06:00"},{species:"Smallmouth Bass",weight:3.2,length:16,province:"ON",location:"Lake Huron",bait:"Drop Shot",weather:"☀️ Sunny",water:"Clear",date:"2025-08-04",time:"07:00"},{species:"Walleye",weight:7.2,length:23,province:"ON",location:"Lake Simcoe",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-20",time:"17:30"},{species:"Smallmouth Bass",weight:2.6,length:14,province:"ON",location:"Georgian Bay",bait:"Tube Jig",weather:"☁️ Overcast",water:"Clear",date:"2025-07-28",time:"07:30"},{species:"Walleye",weight:8.4,length:24,province:"ON",location:"Georgian Bay",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-08-15",time:"06:00"},],"ai_on2":[{species:"Muskellunge",weight:18.4,length:44,province:"ON",location:"Muskoka Lakes",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-08-05",time:"06:30",notes:"Biggest muskie of my life. 60-minute battle."},{species:"Walleye",weight:8.4,length:24,province:"ON",location:"Lake of the Woods",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Clear",date:"2025-07-16",time:"06:00"},{species:"Muskellunge",weight:16.8,length:42,province:"ON",location:"Rainy Lake",bait:"Glide Bait",weather:"☀️ Sunny",water:"Clear",date:"2025-07-28",time:"07:00"},{species:"Walleye",weight:7.8,length:23,province:"ON",location:"Lake Erie",bait:"Blade Bait",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-09-12",time:"06:00"},{species:"Muskellunge",weight:17.6,length:43,province:"ON",location:"Muskoka Lakes",bait:"Double Cowgirl",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-09-20",time:"07:30"},{species:"Walleye",weight:9.2,length:25,province:"ON",location:"Lake of the Woods",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Clear",date:"2025-07-24",time:"06:00"},{species:"Muskellunge",weight:16.2,length:41,province:"ON",location:"Muskoka Lakes",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-18",time:"07:00"},{species:"Walleye",weight:8.6,length:24,province:"ON",location:"Lake of the Woods",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-05",time:"17:00"},{species:"Muskellunge",weight:17.2,length:43,province:"ON",location:"Rainy Lake",bait:"Bulldawg",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-09-05",time:"07:30"},{species:"Walleye",weight:7.4,length:23,province:"ON",location:"Lake Erie",bait:"Lindy Rig",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-09-18",time:"06:00"},],"ai_on3":[{species:"Walleye",weight:8.4,length:24,province:"ON",location:"Lake Nipissing",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-18",time:"06:00",notes:"Guiding today. Client's first walleye!"},{species:"Walleye",weight:7.6,length:23,province:"ON",location:"Lake Nipissing",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-02",time:"17:30"},{species:"Walleye",weight:8.8,length:24,province:"ON",location:"French River",bait:"Blade Bait",weather:"☀️ Sunny",water:"Clear",date:"2025-07-08",time:"06:30"},{species:"Walleye",weight:7.2,length:23,province:"ON",location:"Lake Nipissing",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-08-20",time:"06:00"},{species:"Northern Pike",weight:11.4,length:33,province:"ON",location:"Lake Nipissing",bait:"Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-05-20",time:"07:00"},],"ai_on4":[{species:"Lake Trout",weight:8.4,length:26,province:"ON",location:"Temagami",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-10",time:"09:00",notes:"Remote canoe route. Found them on a deep shoal."},{species:"Brook Trout",weight:1.8,length:13,province:"ON",location:"Temagami",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-06-22",time:"07:30"},{species:"Lake Trout",weight:7.8,length:25,province:"ON",location:"Lake Nipissing",bait:"Large Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-05-14",time:"10:00"},{species:"Brook Trout",weight:2.0,length:14,province:"ON",location:"Ottawa River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-04",time:"08:00"},],"ai_on5":[{species:"Walleye",weight:8.8,length:24,province:"ON",location:"Lake Erie",bait:"Blade Bait",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-09-08",time:"06:00",notes:"Lake Erie trolling. Limit in two hours."},{species:"Walleye",weight:7.4,length:23,province:"ON",location:"Lake Erie",bait:"Rapala",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-18",time:"06:30"},{species:"Yellow Perch",weight:1.2,length:11,province:"ON",location:"Lake Erie",bait:"Live Minnow",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"09:00",notes:"Jumbo perch. Best table fare in freshwater."},{species:"Walleye",weight:7.8,length:23,province:"ON",location:"Lake Ontario",bait:"Jig & Twister",weather:"🌬️ Windy",water:"Slightly Stained",date:"2025-07-12",time:"06:00"},{species:"Walleye",weight:9.4,length:25,province:"ON",location:"Lake Erie",bait:"Lindy Rig",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-15",time:"07:00"},],"ai_on6":[{species:"Muskellunge",weight:18.2,length:44,province:"ON",location:"St. Lawrence River",bait:"Bucktail Spinner",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-20",time:"07:00",notes:"St. Lawrence muskie. Current addict."},{species:"Smallmouth Bass",weight:3.4,length:16,province:"ON",location:"St. Lawrence River",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-07-14",time:"07:30"},{species:"Muskellunge",weight:16.8,length:42,province:"ON",location:"Lake Ontario",bait:"Double Cowgirl",weather:"☁️ Overcast",water:"Slightly Stained",date:"2025-09-10",time:"07:00"},{species:"Muskellunge",weight:17.4,length:43,province:"ON",location:"St. Lawrence River",bait:"Glide Bait",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-07-28",time:"06:30",notes:"Hybrid beast in the current seam."},{species:"Smallmouth Bass",weight:2.8,length:14,province:"ON",location:"Lake Ontario",bait:"Drop Shot",weather:"☀️ Sunny",water:"Clear",date:"2025-07-22",time:"08:00"},],"ai_qc1":[{species:"Brook Trout",weight:2.4,length:15,province:"QC",location:"Lac Saint-Jean",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-08",time:"07:30",notes:"Ouananiche on a dry. Dream fish."},{species:"Brook Trout",weight:1.8,length:13,province:"QC",location:"Gatineau River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-20",time:"08:00"},{species:"Walleye",weight:6.8,length:22,province:"QC",location:"Rivière-des-Outaouais",bait:"Jig & Twister",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-18",time:"06:00"},{species:"Brook Trout",weight:2.8,length:16,province:"QC",location:"Lac Saint-Jean",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-05",time:"07:00"},],"ai_qc2":[{species:"Walleye",weight:7.2,length:22,province:"QC",location:"Ottawa River",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-15",time:"06:00"},{species:"Walleye",weight:6.8,length:21,province:"QC",location:"Rivière-des-Outaouais",bait:"Blade Bait",weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:"2025-08-10",time:"06:30"},{species:"Walleye",weight:7.6,length:23,province:"QC",location:"Ottawa River",bait:"Live Minnow",weather:"☁️ Overcast",water:"Stained",date:"2025-06-28",time:"07:00"},],"ai_qc3":[{species:"Brook Trout",weight:2.6,length:16,province:"QC",location:"Lac Bouchette",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-12",time:"07:00",notes:"Assinica region. World record territory."},{species:"Brook Trout",weight:2.2,length:15,province:"QC",location:"Rivière-des-Outaouais",bait:"Fly (Nymph)",weather:"☁️ Overcast",water:"Clear",date:"2025-06-18",time:"08:30"},{species:"Lake Trout",weight:8.2,length:26,province:"QC",location:"Lac Saint-Jean",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-05-20",time:"09:00"},{species:"Brook Trout",weight:2.8,length:16,province:"QC",location:"Lac Aylmer",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-08-08",time:"07:30"},{species:"Brook Trout",weight:1.8,length:13,province:"QC",location:"Lac Bouchette",bait:"Fly (Nymph)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-20",time:"08:00"},],"ai_qc4":[{species:"Brook Trout",weight:2.2,length:15,province:"QC",location:"Lac Massawippi",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"07:00"},{species:"Brook Trout",weight:1.8,length:13,province:"QC",location:"St. Francis River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-25",time:"08:30"},{species:"Brook Trout",weight:2.6,length:16,province:"QC",location:"Yamaska River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-02",time:"08:00"},{species:"Lake Trout",weight:7.8,length:25,province:"QC",location:"Lac Saint-Pierre",bait:"Large Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-05-18",time:"09:00"},],"ai_qc5":[{species:"Walleye",weight:6.8,length:22,province:"QC",location:"St. Lawrence River",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-10",time:"17:00"},{species:"Walleye",weight:7.4,length:23,province:"QC",location:"Lac Champlain",bait:"Live Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-22",time:"06:00"},],"ai_nb1":[{species:"Brook Trout",weight:2.2,length:15,province:"NB",location:"Miramichi River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-15",time:"07:00",notes:"Atlantic salmon and brook trout. Miramichi magic."},{species:"Brook Trout",weight:1.8,length:13,province:"NB",location:"Miramichi River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-22",time:"08:00"},{species:"Brook Trout",weight:2.6,length:16,province:"NB",location:"Restigouche River",bait:"Fly (Dry)",weather:"☁️ Overcast",water:"Clear",date:"2025-08-05",time:"07:30"},{species:"Brook Trout",weight:1.6,length:13,province:"NB",location:"Tobique River",bait:"Fly (Nymph)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-28",time:"08:30"},{species:"Brook Trout",weight:2.4,length:15,province:"NB",location:"Salmon River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-09-08",time:"07:00"},],"ai_nb2":[{species:"Brook Trout",weight:2.8,length:16,province:"NB",location:"Restigouche River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"06:30",notes:"World-class Restigouche salmon run."},{species:"Brook Trout",weight:2.2,length:15,province:"NB",location:"Miramichi River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-08",time:"07:00"},{species:"Brook Trout",weight:2.6,length:16,province:"NB",location:"Tobique River",bait:"Fly (Dry)",weather:"☁️ Overcast",water:"Clear",date:"2025-06-28",time:"08:00"},{species:"Brook Trout",weight:2.4,length:15,province:"NB",location:"Restigouche River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-09-12",time:"07:30"},{species:"Northern Pike",weight:10.4,length:31,province:"NB",location:"Grand Lake",bait:"Large Bucktail",weather:"☀️ Sunny",water:"Clear",date:"2025-05-20",time:"07:30"},],"ai_nb3":[{species:"Smallmouth Bass",weight:2.8,length:14,province:"NB",location:"Grand Lake",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-07-12",time:"07:30"},{species:"Smallmouth Bass",weight:3.2,length:15,province:"NB",location:"Mactaquac Lake",bait:"Drop Shot",weather:"☀️ Sunny",water:"Clear",date:"2025-07-25",time:"07:00"},{species:"Smallmouth Bass",weight:2.6,length:14,province:"NB",location:"Grand Lake",bait:"Tube Jig",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-04",time:"08:00"},],"ai_nb4":[{species:"Brook Trout",weight:2.2,length:15,province:"NB",location:"Tobique River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-08",time:"07:00",notes:"Guiding today. Perfect conditions."},{species:"Brook Trout",weight:2.8,length:16,province:"NB",location:"Nashwaak River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-14",time:"08:30"},{species:"Brook Trout",weight:1.8,length:13,province:"NB",location:"Restigouche River",bait:"Fly (Dry)",weather:"☁️ Overcast",water:"Clear",date:"2025-06-20",time:"07:30"},{species:"Walleye",weight:6.8,length:22,province:"NB",location:"St. John River",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-18",time:"06:00"},],"ai_ns1":[{species:"Brook Trout",weight:2.2,length:15,province:"NS",location:"Margaree River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"07:00",notes:"Cape Breton Highlands. Atlantic salmon country."},{species:"Brook Trout",weight:1.6,length:13,province:"NS",location:"Mersey River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-15",time:"08:00"},{species:"Brook Trout",weight:2.6,length:16,province:"NS",location:"Margaree River",bait:"Fly (Dry)",weather:"☁️ Overcast",water:"Clear",date:"2025-08-10",time:"07:30"},{species:"Brook Trout",weight:1.8,length:13,province:"NS",location:"LaHave River",bait:"Fly (Nymph)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-09-05",time:"08:00"},],"ai_ns2":[{species:"Smallmouth Bass",weight:2.8,length:14,province:"NS",location:"Bras d'Or Lake",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-07-14",time:"07:30",notes:"Bras d'Or smallmouth. Nova Scotia's best kept secret."},{species:"Smallmouth Bass",weight:3.2,length:15,province:"NS",location:"Bras d'Or Lake",bait:"Drop Shot",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-28",time:"08:00"},{species:"Smallmouth Bass",weight:2.4,length:14,province:"NS",location:"Bras d'Or Lake",bait:"Tube Jig",weather:"☀️ Sunny",water:"Clear",date:"2025-08-12",time:"07:30"},],"ai_ns3":[{species:"Brook Trout",weight:1.4,length:11,province:"NS",location:"Shubenacadie River",bait:"Live Minnow",weather:"☀️ Sunny",water:"Slightly Stained",date:"2025-07-20",time:"08:00"},{species:"Brook Trout",weight:1.6,length:12,province:"NS",location:"Philip River",bait:"Worm / Night Crawler",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-08",time:"09:00"},],"ai_ns4":[{species:"Brook Trout",weight:1.8,length:13,province:"NS",location:"Kejimkujik Lake",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-10",time:"07:30",notes:"Kejimkujik wilderness. No motors. Pure silence."},{species:"Brook Trout",weight:1.6,length:13,province:"NS",location:"Annapolis River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-20",time:"08:00"},{species:"Brook Trout",weight:2.2,length:15,province:"NS",location:"Tobeatic Wilderness",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-12",time:"07:00"},],"ai_pei1":[{species:"Brook Trout",weight:1.6,length:12,province:"PEI",location:"Winter River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-06-18",time:"07:30"},{species:"Brook Trout",weight:2.2,length:15,province:"PEI",location:"Clyde River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-08",time:"08:00"},{species:"Brook Trout",weight:1.8,length:13,province:"PEI",location:"West River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-02",time:"07:00"}],"ai_pei2":[{species:"Brook Trout",weight:1.4,length:11,province:"PEI",location:"Dunk River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-14",time:"07:30"},{species:"Brook Trout",weight:1.6,length:12,province:"PEI",location:"Mill River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-25",time:"08:30"}],"ai_pei3":[{species:"Brook Trout",weight:1.8,length:13,province:"PEI",location:"Montague River",bait:"Worm / Night Crawler",weather:"☀️ Sunny",water:"Clear",date:"2025-07-12",time:"08:00"},{species:"Brook Trout",weight:1.6,length:12,province:"PEI",location:"Brudenell River",bait:"Small Minnow",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-28",time:"07:30"},{species:"Brook Trout",weight:2.0,length:14,province:"PEI",location:"Morell River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-09-02",time:"07:00"}],"ai_pei4":[{species:"Brook Trout",weight:1.4,length:11,province:"PEI",location:"Naufrage River",bait:"Worm / Night Crawler",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"09:00"},{species:"Brook Trout",weight:1.6,length:12,province:"PEI",location:"Pisquid River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-08",time:"08:00"}],"ai_nl1":[{species:"Brook Trout",weight:2.2,length:15,province:"NL",location:"Gander River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-12",time:"07:00",notes:"Newfoundland brook trout. Atlantic salmon country."},{species:"Brook Trout",weight:1.8,length:13,province:"NL",location:"Exploits River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-25",time:"08:30"},{species:"Lake Trout",weight:7.8,length:25,province:"NL",location:"Red Indian Lake",bait:"Spoon",weather:"☁️ Overcast",water:"Clear",date:"2025-06-18",time:"09:00"},{species:"Brook Trout",weight:2.6,length:16,province:"NL",location:"Salmon River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-09-05",time:"08:00"},{species:"Brook Trout",weight:2.8,length:16,province:"NL",location:"Grand Lake",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-10",time:"07:30"},],"ai_nl2":[{species:"Brook Trout",weight:2.2,length:15,province:"NL",location:"Humber River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"07:30",notes:"Western NL salmon run. Humber River at peak."},{species:"Brook Trout",weight:1.8,length:13,province:"NL",location:"Portland Creek",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-05",time:"08:00"},{species:"Lake Trout",weight:8.2,length:26,province:"NL",location:"Deer Lake",bait:"Spoon",weather:"☁️ Overcast",water:"Clear",date:"2025-05-22",time:"09:30"},{species:"Brook Trout",weight:2.6,length:16,province:"NL",location:"Humber River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-09-12",time:"07:00"},],"ai_nl3":[{species:"Lake Trout",weight:9.4,length:28,province:"NL",location:"Grand Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"08:00",notes:"Labrador lake trout. Fly-in camp."},{species:"Lake Trout",weight:8.8,length:27,province:"NL",location:"Victoria Lake",bait:"Large Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-08-08",time:"09:00"},{species:"Northern Pike",weight:11.4,length:33,province:"NL",location:"Grand Lake",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-14",time:"07:00"},{species:"Lake Trout",weight:8.2,length:26,province:"NL",location:"Meelpaeg Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-06-25",time:"09:30"},{species:"Lake Trout",weight:9.8,length:29,province:"NL",location:"Grand Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-08-18",time:"09:00"},{species:"Northern Pike",weight:10.8,length:32,province:"NL",location:"Grand Lake",bait:"Spinnerbait",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-28",time:"07:30"},],"ai_nl4":[{species:"Brook Trout",weight:1.8,length:13,province:"NL",location:"Grand Lake",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Clear",date:"2025-07-15",time:"07:30"},{species:"Brook Trout",weight:2.2,length:15,province:"NL",location:"Western Brook Pond",bait:"Fly (Nymph)",weather:"☁️ Overcast",water:"Crystal Clear",date:"2025-08-05",time:"08:00"},{species:"Brook Trout",weight:1.6,length:12,province:"NL",location:"Stephen Pond",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-20",time:"09:00"}],"ai_nl5":[{species:"Brook Trout",weight:2.0,length:14,province:"NL",location:"Portland Creek",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-22",time:"07:30"},{species:"Brook Trout",weight:1.6,length:12,province:"NL",location:"Western Brook Pond",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-08-12",time:"08:00"}],"ai_yt1":[{species:"Arctic Grayling",weight:1.6,length:14,province:"YT",location:"Yukon River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-15",time:"07:00",notes:"Midnight sun grayling. Land of the midnight sun."},{species:"Arctic Grayling",weight:1.4,length:13,province:"YT",location:"Takhini River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-05",time:"07:30"},{species:"Lake Trout",weight:8.8,length:27,province:"YT",location:"Teslin Lake",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-22",time:"09:00"},{species:"Arctic Grayling",weight:1.8,length:15,province:"YT",location:"Nordenskiold River",bait:"Fly (Dry)",weather:"☁️ Overcast",water:"Clear",date:"2025-08-14",time:"08:00"},{species:"Lake Trout",weight:9.2,length:28,province:"YT",location:"Kusawa Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-06-28",time:"09:00"},{species:"Arctic Grayling",weight:1.6,length:14,province:"YT",location:"Yukon River",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-09-05",time:"08:00"},],"ai_yt2":[{species:"Lake Trout",weight:9.8,length:29,province:"YT",location:"Kluane Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-18",time:"09:00",notes:"Kluane lake trout. St. Elias Mountains backdrop."},{species:"Lake Trout",weight:9.2,length:28,province:"YT",location:"Kluane Lake",bait:"Large Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-08-08",time:"09:30"},{species:"Northern Pike",weight:10.8,length:32,province:"YT",location:"Tagish Lake",bait:"Spinnerbait",weather:"☀️ Sunny",water:"Clear",date:"2025-06-20",time:"07:30"},{species:"Arctic Grayling",weight:1.4,length:13,province:"YT",location:"Dezadeash Lake",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-07-28",time:"07:30"},],"ai_yt3":[{species:"Arctic Grayling",weight:1.6,length:14,province:"YT",location:"Big Salmon River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-10",time:"07:00",notes:"Remote river access by canoe. Worth every portage."},{species:"Arctic Grayling",weight:1.4,length:13,province:"YT",location:"Big Salmon River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-05",time:"07:30"},{species:"Arctic Grayling",weight:1.8,length:15,province:"YT",location:"Braeburn Lake",bait:"Fly (Nymph)",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-25",time:"08:00"}],"ai_yt4":[{species:"Lake Trout",weight:7.8,length:25,province:"YT",location:"Teslin Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-14",time:"09:00"},{species:"Lake Trout",weight:8.2,length:26,province:"YT",location:"Fox Lake",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-28",time:"08:00"}],"ai_nt1":[{species:"Lake Trout",weight:9.2,length:28,province:"NT",location:"Great Bear Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-25",time:"09:00",notes:"Great Bear Lake. World record territory."},{species:"Lake Trout",weight:8.8,length:27,province:"NT",location:"Great Bear Lake",bait:"Large Rapala",weather:"☁️ Overcast",water:"Clear",date:"2025-08-10",time:"09:30"},{species:"Northern Pike",weight:11.8,length:34,province:"NT",location:"Mackenzie River",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-12",time:"07:30",notes:"Mackenzie River pike. Remote as it gets."},{species:"Lake Trout",weight:9.6,length:29,province:"NT",location:"Great Slave Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-06-22",time:"09:00"},{species:"Arctic Grayling",weight:1.6,length:14,province:"NT",location:"Lockhart River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-08-15",time:"08:00",notes:"Trophy grayling on a Wulff dry."},{species:"Lake Trout",weight:8.4,length:26,province:"NT",location:"Great Bear Lake",bait:"Tube Jig",weather:"☁️ Overcast",water:"Clear",date:"2025-09-02",time:"09:30"},{species:"Northern Pike",weight:12.4,length:35,province:"NT",location:"Mackenzie River",bait:"Spinnerbait",weather:"☀️ Sunny",water:"Clear",date:"2025-08-02",time:"07:00"},{species:"Lake Trout",weight:9.0,length:28,province:"NT",location:"Artillery Lake",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-18",time:"09:00"},],"ai_nt2":[{species:"Northern Pike",weight:11.8,length:34,province:"NT",location:"Mackenzie River",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-08",time:"07:30"},{species:"Lake Trout",weight:8.4,length:26,province:"NT",location:"Great Slave Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-06-20",time:"09:00"},{species:"Burbot",weight:3.2,length:20,province:"NT",location:"Mackenzie River",bait:"Dead Smelt",weather:"❄️ Cold/Snowy",water:"Slightly Stained",date:"2025-01-25",time:"13:00",notes:"Mackenzie River burbot through the ice."},{species:"Northern Pike",weight:12.2,length:35,province:"NT",location:"Mackenzie River",bait:"Rapala",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-20",time:"07:30"},],"ai_nt3":[{species:"Walleye",weight:7.8,length:23,province:"NT",location:"Great Slave Lake",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Clear",date:"2025-07-14",time:"06:30",notes:"Great Slave walleye. Best kept secret in the NWT."},{species:"Walleye",weight:7.2,length:23,province:"NT",location:"Great Slave Lake",bait:"Live Minnow",weather:"☀️ Sunny",water:"Clear",date:"2025-08-02",time:"17:00"},{species:"Lake Trout",weight:8.4,length:26,province:"NT",location:"Yellowknife River",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-06-18",time:"09:00"},{species:"Walleye",weight:8.2,length:24,province:"NT",location:"Great Slave Lake",bait:"Jig & Twister",weather:"☀️ Sunny",water:"Clear",date:"2025-08-20",time:"06:00"},],"ai_nt4":[{species:"Lake Trout",weight:8.8,length:27,province:"NT",location:"Taltson River",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-20",time:"09:00",notes:"Taltson Lake trout. Remote NWT camp."},{species:"Northern Pike",weight:11.2,length:33,province:"NT",location:"Nonacho Lake",bait:"Large Bucktail",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-28",time:"07:30"},{species:"Lake Trout",weight:8.2,length:26,province:"NT",location:"Taltson River",bait:"Tube Jig",weather:"☁️ Overcast",water:"Clear",date:"2025-08-10",time:"09:30"},],"ai_nu1":[{species:"Lake Trout",weight:9.4,length:28,province:"NU",location:"Baker Lake",bait:"Spoon",weather:"☀️ Sunny",water:"Clear",date:"2025-07-22",time:"09:00",notes:"Baker Lake arctic char and lake trout. End of the road."},{species:"Arctic Grayling",weight:1.6,length:14,province:"NU",location:"Kazan River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-07-28",time:"07:30",notes:"Kazan River grayling. True Canadian north."},{species:"Lake Trout",weight:8.8,length:27,province:"NU",location:"Dubawnt Lake",bait:"Large Rapala",weather:"☀️ Sunny",water:"Clear",date:"2025-08-05",time:"09:00"},{species:"Lake Trout",weight:9.2,length:28,province:"NU",location:"Baker Lake",bait:"Spoon",weather:"☁️ Overcast",water:"Clear",date:"2025-07-15",time:"09:30"},{species:"Arctic Grayling",weight:1.4,length:13,province:"NU",location:"Thelon River",bait:"Fly (Dry)",weather:"⛅ Partly Cloudy",water:"Crystal Clear",date:"2025-08-12",time:"07:00"},],"ai_nu2":[{species:"Arctic Grayling",weight:1.6,length:14,province:"NU",location:"Thelon River",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-07-18",time:"07:00",notes:"Thelon River grayling. No roads. Fly-in only."},{species:"Lake Trout",weight:8.4,length:26,province:"NU",location:"Kazan River",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-28",time:"09:00"},{species:"Arctic Grayling",weight:1.4,length:13,province:"NU",location:"Back River",bait:"Fly (Nymph)",weather:"☁️ Overcast",water:"Clear",date:"2025-08-08",time:"08:00"},],"ai_nu3":[{species:"Lake Trout",weight:7.8,length:25,province:"NU",location:"Iqaluit Area Lakes",bait:"Spoon",weather:"❄️ Cold/Snowy",water:"Clear",date:"2025-02-20",time:"12:00",notes:"Ice fishing for arctic char near Iqaluit."},{species:"Arctic Grayling",weight:1.2,length:12,province:"NU",location:"Kugluktuk River",bait:"Small Spinner",weather:"☀️ Sunny",water:"Clear",date:"2025-07-15",time:"09:00"}],"ai_nu4":[{species:"Lake Trout",weight:7.4,length:24,province:"NU",location:"Rankin Inlet Area",bait:"Spoon",weather:"⛅ Partly Cloudy",water:"Clear",date:"2025-07-20",time:"09:30"},{species:"Arctic Grayling",weight:1.2,length:12,province:"NU",location:"Kivalliq Region Lakes",bait:"Fly (Dry)",weather:"☀️ Sunny",water:"Crystal Clear",date:"2025-08-02",time:"08:00"}],};  const AI_TRIPS = {
  "ai_bc1": [{id:"t_bc1_1",uid:"ai_bc1",title:"Fraser River Peak Chinook Run",date:"2025-07-28",province:"BC",location:"Fraser River",duration:"3 days",companions:"With guide",weather:"☀️ Sunny",water:"Clear",notes:"Best chinook run in years. Hit three trophies on day one. The Fraser was absolutely stacked with fish. Guide put us on them immediately.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_bc3": [{id:"t_bc3_1",uid:"ai_bc3",title:"Skeena Steelhead Pilgrimage",date:"2025-08-01",province:"BC",location:"Skeena River",duration:"5+ days",companions:"Solo",weather:"☀️ Sunny",water:"Crystal Clear",notes:"Every fall I make this trip. The Skeena is a cathedral. Steelhead on a skater dry is the pinnacle of fly fishing. No phone service, no internet, no problem.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_bc5": [{id:"t_bc5_1",uid:"ai_bc5",title:"Campbell River Tyee Hunt",date:"2025-07-14",province:"BC",location:"Campbell River",duration:"2 days",companions:"Solo",weather:"☀️ Sunny",water:"Clear",notes:"Campbell River is the Tyee capital of the world. 52 lb chinook on day one. Row-only zone. Old school fishing.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_sk2": [{id:"t_sk2_1",uid:"ai_sk2",title:"Tobin Lake Walleye Marathon",date:"2025-07-18",province:"SK",location:"Tobin Lake",duration:"Full day",companions:"With buddy",weather:"☁️ Overcast",water:"Slightly Stained",notes:"Tobin Lake deserves its reputation as one of the world's greatest walleye fisheries. We had 22 walleye between us, 8 over 10 lbs. Overcast day = perfect conditions.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_on2": [{id:"t_on2_1",uid:"ai_on2",title:"Muskoka Muskie Mission",date:"2025-08-05",province:"ON",location:"Muskoka Lakes",duration:"3 days",companions:"With guide Mike",weather:"⛅ Partly Cloudy",water:"Slightly Stained",notes:"Muskoka muskie season is unmatched in Canada. Guide Mike put us on them every day. The 42 pounder on day 3 was the fish of my life. 60 minutes on the line.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_nt1": [{id:"t_nt1_1",uid:"ai_nt1",title:"Great Bear Lake — World Record Hunt",date:"2025-07-25",province:"NT",location:"Great Bear Lake",duration:"Week",companions:"With guide",weather:"☀️ Sunny",water:"Clear",notes:"Great Bear Lake is the clearest, deepest lake in Canada. Lake trout stack up in the shallows in July. 52 lb fish on day one. World record is 102 lbs and I believe it.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_qc3": [{id:"t_qc3_1",uid:"ai_qc3",title:"Assinica Brook Trout Quest",date:"2025-07-12",province:"QC",location:"Lac Bouchette",duration:"5+ days",companions:"Solo",weather:"☀️ Sunny",water:"Crystal Clear",notes:"Quebec's James Bay watershed holds world-record brook trout. Fly-in camp, no roads, no crowds. The 8+ lb brook trout is real. I've seen them. Come find out.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_nb2": [{id:"t_nb2_1",uid:"ai_nb2",title:"Restigouche Atlantic Salmon Run",date:"2025-07-20",province:"NB",location:"Restigouche River",duration:"3 days",companions:"With buddy",weather:"☀️ Sunny",water:"Clear",notes:"Restigouche salmon on a dry fly. If you've never experienced Atlantic salmon fly fishing you haven't lived. The fish are powerful beyond belief.",catchIds:[],coverPhoto:null,rating:5}],
  "ai_yt1": [{id:"t_yt1_1",uid:"ai_yt1",title:"Midnight Sun Grayling",date:"2025-07-15",province:"YT",location:"Yukon River",duration:"Full day",companions:"Solo",weather:"☀️ Sunny",water:"Crystal Clear",notes:"Fishing at midnight with the sun still up. Arctic grayling rising to dry flies while the mountains glow gold. The Yukon is unlike anywhere else on earth.",catchIds:[],coverPhoto:null,rating:5}],
};

(function loadEcosystem(){
  AI_USERS.forEach(u => {

    if(DB.users.find(x=>x.id===u.id)) return;
    DB.users.push(u);

    const rawCatches = AI_CATCHES[u.id] || [];
    DB.catches[u.id] = rawCatches.map((c,i)=>({...c, id:u.id+"_c"+i, uid:u.id}));

    const rawTrips = AI_TRIPS[u.id] || [];

    const myCatches = DB.catches[u.id] || [];
    DB.trips[u.id] = rawTrips.map(t => ({
      ...t,
      catchIds: myCatches.slice(0, Math.min(3, myCatches.length)).map(c=>c.id),
    }));
    DB.notifications[u.id] = [];
  });

  const follows = [
    ["ai_bc1","ai_bc3"],["ai_bc3","ai_bc5"],["ai_bc5","ai_bc1"],
    ["ai_ab1","ai_ab3"],["ai_ab3","ai_bc1"],
    ["ai_sk1","ai_sk2"],["ai_sk2","ai_sk3"],["ai_sk2","ai_mb2"],
    ["ai_mb1","ai_mb2"],["ai_mb2","ai_mb4"],["ai_mb4","ai_nt1"],
    ["ai_on1","ai_on2"],["ai_on2","ai_on6"],["ai_on6","ai_on2"],
    ["ai_on2","ai_on3"],["ai_on3","ai_on5"],
    ["ai_qc1","ai_qc3"],["ai_qc3","ai_nb2"],
    ["ai_nb1","ai_nb2"],["ai_nb2","ai_ns1"],
    ["ai_nt1","ai_nt2"],["ai_nt1","ai_yt2"],["ai_yt1","ai_yt2"],
    ["ai_nl3","ai_nt1"],["ai_nu1","ai_nt1"],
  ];
  follows.forEach(([a,b])=>{
    const ua = DB.users.find(u=>u.id===a);
    const ub = DB.users.find(u=>u.id===b);
    if(ua&&!ua.friends.includes(b)) ua.friends.push(b);

    const bCatches = DB.catches[b]||[];
    bCatches.filter(c=>c.trophy).slice(0,1).forEach(c=>{
      if(!DB.notifications[a]) DB.notifications[a]=[];
      DB.notifications[a].push({
        id:"ain_"+a+"_"+b+"_"+c.id, type:"trophy",
        fromUid:b, fromName:ub?.username||"Angler",
        species:c.species, weight:c.weight,
        date:c.date, read:true,
        ts:c.date+"T08:00:00",
      });
    });
  });

  const realToAI = {
    "u1": ["ai_mb2","ai_mb4","ai_sk2"],
    "u2": ["ai_on2","ai_on6","ai_bc3"],
    "u3": ["ai_on2","ai_on6","ai_nt1"],
  };
  Object.entries(realToAI).forEach(([uid,aids])=>{
    const u = DB.users.find(x=>x.id===uid);
    if(!u) return;
    aids.forEach(aid=>{
      if(!u.friends.includes(aid)) u.friends.push(aid);
    });
  });

  ["u1","u2","u3"].forEach(uid=>{
    const u = DB.users.find(x=>x.id===uid);
    if(!u) return;
    (u.friends||[]).forEach(fid=>{
      const fc = DB.catches[fid]||[];
      fc.filter(c=>c.trophy).slice(0,2).forEach(c=>{
        const fu = DB.users.find(x=>x.id===fid);
        if(!DB.notifications[uid]) DB.notifications[uid]=[];
        const alreadyHas = DB.notifications[uid].some(n=>n.id==="ain_"+uid+"_"+fid+"_"+c.id);
        if(!alreadyHas){
          DB.notifications[uid].push({
            id:"ain_"+uid+"_"+fid+"_"+c.id, type:"trophy",
            fromUid:fid, fromName:fu?.username||"Angler",
            species:c.species, weight:c.weight,
            date:c.date, read:false,
            ts:c.date+"T08:00:00",
          });
        }
      });
    });
  });
})();

(function boostTopAnglers(){
  function addCatches(uid, extra){
    const existing = DB.catches[uid] || [];
    const newOnes = extra.map((c,i)=>({...c, id:uid+"_x"+i, uid}));
    DB.catches[uid] = [...existing, ...newOnes];
  }

  addCatches("ai_nt1", [
    ...Array.from({length:14},(_,i)=>({species:"Lake Trout",    weight:8+i*0.2,  length:28+i, province:"NT",location:"Great Bear Lake",   bait:"Spoon",           weather:"☀️ Sunny",       water:"Clear",         date:`2024-0${(i%8)+1}-${10+i}`})),
    ...Array.from({length:10},(_,i)=>({species:"Northern Pike", weight:11+i*0.2, length:32+i, province:"NT",location:"Mackenzie River",   bait:"Large Bucktail",  weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-0${(i%8)+1}-${5+i}`})),
    ...Array.from({length:8}, (_,i)=>({species:"Arctic Grayling",weight:1.8+i*0.1,length:14+i,province:"NT",location:"Lockhart River",    bait:"Fly (Dry)",       weather:"☀️ Sunny",       water:"Crystal Clear", date:`2024-0${(i%8)+1}-${8+i}`})),
    ...Array.from({length:6}, (_,i)=>({species:"Walleye",       weight:7+i*0.2,  length:22+i, province:"NT",location:"Great Slave Lake",  bait:"Jig & Twister",   weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-1${i%2}-0${i+1}`})),
    ...Array.from({length:5}, (_,i)=>({species:"Burbot",        weight:4+i*0.2,  length:22+i, province:"NT",location:"Great Bear Lake",   bait:"Dead Smelt",      weather:"❄️ Cold/Snowy",  water:"Clear",         date:`2024-01-${i+5}`})),
    ...Array.from({length:4}, (_,i)=>({species:"Lake Trout",    weight:9+i*0.2,  length:28+i, province:"YT",location:"Kluane Lake",       bait:"Spoon",           weather:"☀️ Sunny",       water:"Clear",         date:`2023-07-${i+10}`})),
  ]);

  addCatches("ai_bc5", [
    ...Array.from({length:14},(_,i)=>({species:"Chinook Salmon",weight:14+i*0.2, length:40+i, province:"BC",location:"Campbell River",   bait:"Herring",         weather:"☀️ Sunny",       water:"Clear",         date:`2024-0${(i%8)+1}-${5+i}`})),
    ...Array.from({length:10},(_,i)=>({species:"Coho Salmon",   weight:7+i*0.2,  length:30+i, province:"BC",location:"Cowichan River",   bait:"Spoon",           weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-0${(i%8)+1}-${8+i}`})),
    ...Array.from({length:8}, (_,i)=>({species:"Rainbow Trout", weight:4+i*0.1,  length:20+i, province:"BC",location:"Skeena River",     bait:"Fly (Dry)",       weather:"☀️ Sunny",       water:"Crystal Clear", date:`2024-0${(i%8)+1}-${12+i}`})),
    ...Array.from({length:6}, (_,i)=>({species:"Sockeye Salmon",weight:5+i*0.2,  length:26+i, province:"BC",location:"Adams River",      bait:"Small Pink Fly",  weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-10-0${i+1}`})),
    ...Array.from({length:4}, (_,i)=>({species:"Brown Trout",   weight:3+i*0.2,  length:18+i, province:"BC",location:"Thompson River",   bait:"Fly (Nymph)",     weather:"☁️ Overcast",    water:"Clear",         date:`2024-07-${i+10}`})),
    ...Array.from({length:4}, (_,i)=>({species:"Lake Trout",    weight:9+i*0.2,  length:28+i, province:"BC",location:"Kootenay Lake",    bait:"Spoon",           weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-05-${i+10}`})),
  ]);

  addCatches("ai_sk2", [
    ...Array.from({length:10},(_,i)=>({species:"Walleye",       weight:7+i*0.2,  length:22+i, province:"SK",location:"Tobin Lake",       bait:"Jig & Twister",   weather:"⛅ Partly Cloudy",water:"Slightly Stained",date:`2024-0${(i%8)+1}-${8+i}`})),
    ...Array.from({length:8}, (_,i)=>({species:"Northern Pike", weight:11+i*0.2, length:32+i, province:"SK",location:"Reindeer Lake",    bait:"Large Bucktail",  weather:"☀️ Sunny",       water:"Clear",         date:`2024-0${(i%8)+1}-${5+i}`})),
    ...Array.from({length:5}, (_,i)=>({species:"Lake Trout",    weight:9+i*0.2,  length:28+i, province:"SK",location:"Reindeer Lake",    bait:"Spoon",           weather:"☁️ Overcast",    water:"Clear",         date:`2024-0${(i%7)+1}-${10+i}`})),
    ...Array.from({length:4}, (_,i)=>({species:"Walleye",       weight:7+i*0.2,  length:22+i, province:"MB",location:"Lake Winnipeg",    bait:"Live Minnow",     weather:"🌬️ Windy",      water:"Slightly Stained",date:`2024-09-0${i+1}`})),
  ]);

  addCatches("ai_on2", [
    ...Array.from({length:8}, (_,i)=>({species:"Walleye",       weight:7+i*0.2,  length:22+i, province:"ON",location:"Lake of the Woods",bait:"Jig & Twister",   weather:"🌬️ Windy",      water:"Clear",         date:`2024-0${(i%8)+1}-${8+i}`})),
    ...Array.from({length:7}, (_,i)=>({species:"Northern Pike", weight:11+i*0.2, length:32+i, province:"ON",location:"Lake Nipissing",   bait:"Rapala",          weather:"☀️ Sunny",       water:"Clear",         date:`2024-0${(i%7)+1}-${5+i}`})),
    ...Array.from({length:5}, (_,i)=>({species:"Smallmouth Bass",weight:3+i*0.1, length:14+i, province:"ON",location:"Georgian Bay",     bait:"Tube Jig",        weather:"☀️ Sunny",       water:"Clear",         date:`2024-07-${i+5}`})),
    ...Array.from({length:4}, (_,i)=>({species:"Largemouth Bass",weight:4+i*0.2, length:16+i, province:"ON",location:"Kawarthas",        bait:"Spinnerbait",     weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-06-${i+8}`})),
  ]);

  addCatches("ai_bc3", [
    ...Array.from({length:9}, (_,i)=>({species:"Rainbow Trout", weight:4+i*0.15, length:20+i, province:"BC",location:"Skeena River",     bait:"Fly (Dry)",       weather:"☀️ Sunny",       water:"Crystal Clear", date:`2024-0${(i%8)+1}-${8+i}`})),
    ...Array.from({length:7}, (_,i)=>({species:"Chinook Salmon",weight:14+i*0.2, length:38+i, province:"BC",location:"Fraser River",     bait:"Herring",         weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-0${(i%8)+1}-${12+i}`})),
    ...Array.from({length:5}, (_,i)=>({species:"Coho Salmon",   weight:7+i*0.2,  length:29+i, province:"BC",location:"Dean River",       bait:"Fly (Dry)",       weather:"☁️ Overcast",    water:"Clear",         date:`2024-08-${i+8}`})),
  ]);

  addCatches("ai_nl3", [
    ...Array.from({length:7}, (_,i)=>({species:"Lake Trout",    weight:9+i*0.2,  length:28+i, province:"NL",location:"Grand Lake",       bait:"Spoon",           weather:"☀️ Sunny",       water:"Clear",         date:`2024-0${(i%8)+1}-${10+i}`})),
    ...Array.from({length:5}, (_,i)=>({species:"Northern Pike", weight:11+i*0.2, length:32+i, province:"NL",location:"Grand Lake",       bait:"Large Bucktail",  weather:"⛅ Partly Cloudy",water:"Clear",         date:`2024-07-${i+8}`})),
    ...Array.from({length:4}, (_,i)=>({species:"Arctic Grayling",weight:1.8+i*0.1,length:14+i,province:"NL",location:"Torrent River",    bait:"Fly (Dry)",       weather:"☀️ Sunny",       water:"Crystal Clear", date:`2024-08-${i+5}`})),
  ]);
})();

function FishSVG({species, size=70}){
  const sp=SPECIES[species]||{};
  const c=sp.color||"#C4A35A";
  const W=120, H=60;
  const body={
    "Walleye":      ()=><g><ellipse cx="58" cy="30" rx="44" ry="19" fill={c}/><ellipse cx="52" cy="29" rx="36" ry="14" fill="#D4B870" opacity=".35"/><path d="M98 30 L115 17 L120 30 L115 43Z" fill={c}/><path d="M58 11 L52 3 L63 3Z" fill={c} opacity=".7"/><path d="M38 12 L33 5 L46 8Z" fill={c} opacity=".6"/><path d="M58 49 L52 57 L63 57Z" fill={c} opacity=".7"/><path d="M78 48 L73 55 L83 51Z" fill={c} opacity=".6"/>{[35,50,65,80].map(x=><line key={x} x1={x} y1="13" x2={x} y2="47" stroke="#0004" strokeWidth=".5"/>)}<ellipse cx="18" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="18" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><ellipse cx="17" cy="26" rx="1.2" ry="1.2" fill="#fff" opacity=".9"/><path d="M10 30 Q14 35 18 33" fill="none" stroke="#0004" strokeWidth=".8"/></g>,
    "Northern Pike":()=><g><ellipse cx="52" cy="30" rx="50" ry="12" fill={c}/><path d="M100 30 L116 21 L122 30 L116 39Z" fill={c}/><ellipse cx="46" cy="30" rx="45" ry="8" fill="#7AA05A" opacity=".3"/>{[20,35,50,65,80,93].map(x=><ellipse key={x} cx={x} cy={30} rx="3" ry="2" fill="#3A6A1A" opacity=".4"/>)}<ellipse cx="8" cy="27" rx="6" ry="5.5" fill="#fff" opacity=".95"/><ellipse cx="8" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><ellipse cx="7" cy="26" rx="1" ry="1" fill="#fff" opacity=".9"/><path d="M3 24 L0 21 L8 23" fill="#fff" opacity=".5"/><path d="M52 18 L47 10 L57 10Z" fill={c} opacity=".7"/><path d="M72 19 L67 12 L77 12Z" fill={c} opacity=".6"/><path d="M52 42 L47 50 L57 50Z" fill={c} opacity=".7"/><path d="M72 41 L67 48 L77 48Z" fill={c} opacity=".6"/></g>,
    "Muskellunge":  ()=><g><ellipse cx="52" cy="30" rx="52" ry="11" fill={c}/><path d="M102 30 L118 21 L124 30 L118 39Z" fill={c}/>{[14,26,38,50,62,74,86,96].map((x,i)=><line key={x} x1={x} y1="20" x2={x+6} y2="40" stroke="#AA4400" strokeWidth="2.5" opacity=".5"/>)}<ellipse cx="6" cy="27" rx="6" ry="5.5" fill="#fff" opacity=".95"/><ellipse cx="6" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M2 24 L-1 21 L6 23" fill="#fff" opacity=".5"/><path d="M52 19 L47 11 L57 11Z" fill={c} opacity=".7"/><path d="M75 20 L70 12 L80 12Z" fill={c} opacity=".65"/><path d="M52 41 L47 49 L57 49Z" fill={c} opacity=".7"/><path d="M75 40 L70 48 L80 48Z" fill={c} opacity=".65"/></g>,
    "Largemouth Bass":()=><g><ellipse cx="56" cy="30" rx="42" ry="21" fill={c}/><ellipse cx="52" cy="30" rx="36" ry="17" fill="#6AAA7A" opacity=".3"/><path d="M94 30 L108 19 L115 30 L108 41Z" fill={c}/><path d="M16 30 Q14 25 20 23 Q12 25 12 30 Q12 35 20 37 Q14 35 16 30Z" fill="#6A3A2A" opacity=".8"/>{[38,52,66,80].map(x=><line key={x} x1={x} y1="11" x2={x} y2="49" stroke="#0003" strokeWidth=".6"/>)}<ellipse cx="22" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="22" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><ellipse cx="21" cy="26" rx="1.2" ry="1.2" fill="#fff" opacity=".9"/><path d="M56 9 L50 1 L62 1Z" fill={c} opacity=".75"/><path d="M56 51 L50 59 L62 59Z" fill={c} opacity=".75"/></g>,
    "Rainbow Trout":()=><g><ellipse cx="56" cy="30" rx="44" ry="17" fill={c}/><ellipse cx="50" cy="30" rx="38" ry="12" fill="#FFB0D0" opacity=".4"/><path d="M96 30 L110 19 L117 30 L110 41Z" fill={c}/><line x1="16" y1="30" x2="94" y2="30" stroke="#FF70B0" strokeWidth="4" opacity=".55"/>{[26,38,50,62,74,84].map(x=><ellipse key={x} cx={x} cy={25} rx="2.5" ry="2" fill="#8A1060" opacity=".5"/>)}<ellipse cx="16" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="16" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><ellipse cx="15" cy="26" rx="1.2" ry="1.2" fill="#fff" opacity=".9"/><path d="M56 13 L50 5 L62 5Z" fill={c} opacity=".7"/><path d="M56 47 L50 55 L62 55Z" fill={c} opacity=".7"/></g>,
    "Lake Trout":   ()=><g><ellipse cx="56" cy="30" rx="46" ry="17" fill={c}/><ellipse cx="50" cy="30" rx="40" ry="13" fill="#8AAABB" opacity=".3"/><path d="M98 30 L113 18 L120 30 L113 42Z" fill={c}/>{[22,34,46,58,70,80,90].map(x=><ellipse key={x} cx={x} cy={30+Math.sin(x)*.5*5} rx="3.5" ry="2.5" fill="#3A5A7A" opacity=".45"/>)}<ellipse cx="14" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="14" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><ellipse cx="13" cy="26" rx="1.2" ry="1.2" fill="#fff" opacity=".9"/><path d="M56 13 L50 5 L62 5Z" fill={c} opacity=".7"/><path d="M56 47 L50 55 L62 55Z" fill={c} opacity=".7"/><path d="M78 16 L72 9 L82 10Z" fill={c} opacity=".6"/><path d="M78 44 L72 51 L82 50Z" fill={c} opacity=".6"/></g>,
    "Brook Trout":  ()=><g><ellipse cx="56" cy="30" rx="42" ry="17" fill={c}/><ellipse cx="50" cy="30" rx="36" ry="12" fill="#FF8860" opacity=".3"/><path d="M94 30 L109 19 L115 30 L109 41Z" fill={c}/>{[24,34,44,54,64,74].map(x=><ellipse key={x} cx={x} cy={27} rx="3.5" ry="2.8" fill="#FFDD88" opacity=".7"/>)}{[29,41,53,65].map(x=><ellipse key={x} cx={x} cy={35} rx="2.5" ry="2.5" fill="#FF3333" opacity=".6"/>)}<ellipse cx="16" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="16" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M56 13 L50 5 L62 5Z" fill={c} opacity=".7"/><path d="M56 47 L50 55 L62 55Z" fill={c} opacity=".7"/></g>,
    "Yellow Perch": ()=><g><ellipse cx="56" cy="30" rx="36" ry="20" fill={c}/><ellipse cx="52" cy="30" rx="30" ry="16" fill="#FFDD44" opacity=".35"/><path d="M88 30 L101 21 L108 30 L101 39Z" fill={c}/>{[32,44,56,66,76].map(x=><rect key={x} x={x-3} y="12" width="7" height="36" rx="2" fill="#2A4A10" opacity=".28"/>)}<ellipse cx="24" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="24" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M56 10 L50 2 L62 2Z" fill={c} opacity=".75"/><path d="M38 11 L33 4 L44 7Z" fill={c} opacity=".6"/><path d="M56 50 L50 58 L62 58Z" fill={c} opacity=".75"/></g>,
    "Channel Catfish":()=><g><ellipse cx="58" cy="30" rx="42" ry="18" fill={c}/><ellipse cx="52" cy="30" rx="36" ry="13" fill="#8A7A5A" opacity=".3"/><path d="M96 30 L110 21 L116 30 L110 39Z" fill={c}/>{[-3,-1,1,3].map(y=><line key={y} x1="20" y1={30+y*2} x2={8-Math.abs(y)*2} y2={30+y*6} stroke={c} strokeWidth="1.8" opacity=".9"/>)}<line x1="20" y1="22" x2="7" y2="12" stroke={c} strokeWidth="1.8" opacity=".9"/><line x1="20" y1="38" x2="7" y2="48" stroke={c} strokeWidth="1.8" opacity=".9"/><ellipse cx="22" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="22" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M58 12 L52 4 L64 4Z" fill={c} opacity=".7"/><path d="M58 48 L52 56 L64 56Z" fill={c} opacity=".7"/></g>,
    "Lake Sturgeon":()=><g><path d="M8 30 Q30 18 70 24 Q104 21 118 30 Q104 39 70 36 Q30 42 8 30Z" fill={c}/>{[22,36,50,64,78,90].map(x=><path key={x} d={`M${x} 22 L${x+4} 14 L${x+8} 22`} fill="#7A6A5A" opacity=".7"/>)}{[22,36,50,64,78,90].map(x=><path key={x+"b"} d={`M${x} 38 L${x+4} 46 L${x+8} 38`} fill="#7A6A5A" opacity=".6"/>)}<path d="M110 30 L122 20 L125 30 L122 40Z" fill={c}/><ellipse cx="12" cy="28" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="12" cy="28" rx="3.5" ry="3.5" fill="#1a1a2e"/><line x1="12" y1="34" x2="5" y2="42" stroke={c} strokeWidth="2.5" opacity=".8"/><line x1="12" y1="34" x2="3" y2="37" stroke={c} strokeWidth="2.5" opacity=".8"/></g>,
    "Arctic Grayling":()=><g><ellipse cx="56" cy="30" rx="44" ry="15" fill={c}/><ellipse cx="50" cy="30" rx="38" ry="10" fill="#8888CC" opacity=".3"/><path d="M97 30 L112 19 L118 30 L112 41Z" fill={c}/><path d="M36 17 Q56 1 76 17" fill="#9977EE" opacity=".7"/><path d="M36 17 Q56 10 76 17" fill="#BBAAFF" opacity=".45"/>{[30,42,54,66,78].map(x=><ellipse key={x} cx={x} cy={37} rx="2.5" ry="2" fill="#5533AA" opacity=".5"/>)}<ellipse cx="16" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="16" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M56 45 L50 53 L62 53Z" fill={c} opacity=".7"/></g>,
    "Carp":()=><g><ellipse cx="56" cy="30" rx="42" ry="22" fill={c}/><ellipse cx="51" cy="30" rx="36" ry="18" fill="#C8A840" opacity=".3"/><path d="M94 30 L107 20 L113 30 L107 40Z" fill={c}/>{[30,42,54,66,78,88].map(x=><path key={x} d={`M${x} 10 Q${x+4} 30 ${x} 50`} fill="none" stroke="#8A6810" strokeWidth="1" opacity=".25"/>)}<line x1="20" y1="27" x2="5" y2="23" stroke={c} strokeWidth="2" opacity=".8"/><line x1="20" y1="33" x2="5" y2="35" stroke={c} strokeWidth="2" opacity=".8"/><ellipse cx="22" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="22" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M56 8 L50 0 L62 0Z" fill={c} opacity=".75"/><path d="M56 52 L50 60 L62 60Z" fill={c} opacity=".75"/></g>,
    "default":()=><g><ellipse cx="58" cy="30" rx="44" ry="18" fill={c}/><path d="M98 30 L114 17 L120 30 L114 43Z" fill={c}/><ellipse cx="20" cy="27" rx="6" ry="6" fill="#fff" opacity=".95"/><ellipse cx="20" cy="27" rx="3.5" ry="3.5" fill="#1a1a2e"/><path d="M58 12 L52 4 L64 4Z" fill={c} opacity=".7"/><path d="M58 48 L52 56 L64 56Z" fill={c} opacity=".7"/></g>,
  };
  const draw=body[species]||body["default"];
  return(
    <svg width={size} height={size*0.54} viewBox={`0 0 ${W} ${H}`} style={{display:"block"}}>
      {draw()}
    </svg>
  );
}

["Smallmouth Bass"].forEach(s=>{if(!({[s]:1})[s]){}; });

function AvatarSVG({av={},size=90,showRod=true}){
  const skin  = av.skin ||"#C8956C";
  const hair  = av.hair ||"#1a1a1a";
  const hatI  = SHOP_ITEMS.find(i=>i.id===av.hat);
  const topI  = SHOP_ITEMS.find(i=>i.id===av.top);
  const botI  = SHOP_ITEMS.find(i=>i.id===av.bot);
  const bootI = SHOP_ITEMS.find(i=>i.id===av.boots);
  const rodI  = SHOP_ITEMS.find(i=>i.id===av.rod);
  const hC  = hatI?.color||"#1a1a2e";
  const tC  = topI?.color||"#1a1a22";
  const bC  = botI?.color||"#2a3a22";
  const boC = bootI?.color||"#1a1a1a";
  const rC  = rodI?.color||"#2a2a2a";
  const hasHat = hatI&&hatI.id!=="hat_none";
  const skinD = "#a06040";

  // Scale everything from a 182x520 base
  const vw = 182;
  const vh = 220;

  return(
    <svg width={size} height={Math.round(size*(vh/vw))} viewBox={`0 0 ${vw} ${vh}`} style={{display:"block",overflow:"visible"}}>

      {/* GROUND SHADOW */}
      <ellipse cx="91" cy="218" rx="50" ry="5" fill="#000" opacity=".18"/>


      {/* BOOTS */}
      <rect x="40" y="178" width="36" height="28" rx="5" fill="#111" stroke="#111" strokeWidth="2"/>
      <rect x="41" y="179" width="34" height="26" rx="4.5" fill={boC}/>
      <ellipse cx="44" cy="202" rx="18" ry="7" fill={boC} stroke="#111" strokeWidth="1.6"/>
      <ellipse cx="40" cy="182" rx="9" ry="3" fill="#fff" opacity=".08"/>
      {[183,188,193,198].map(y=>(
        <g key={y}>
          <circle cx="36" cy={y} r="1.5" fill="#444" opacity=".7"/>
          <circle cx="54" cy={y} r="1.5" fill="#444" opacity=".7"/>
          <line x1="36" y1={y} x2="54" y2={y} stroke="#333" strokeWidth="1" opacity=".4"/>
        </g>
      ))}
      <rect x="96" y="178" width="36" height="28" rx="5" fill="#111" stroke="#111" strokeWidth="2"/>
      <rect x="97" y="179" width="34" height="26" rx="4.5" fill={boC}/>
      <ellipse cx="106" cy="202" rx="18" ry="7" fill={boC} stroke="#111" strokeWidth="1.6"/>
      <ellipse cx="100" cy="182" rx="9" ry="3" fill="#fff" opacity=".08"/>
      {[183,188,193,198].map(y=>(
        <g key={y}>
          <circle cx="92" cy={y} r="1.5" fill="#444" opacity=".7"/>
          <circle cx="110" cy={y} r="1.5" fill="#444" opacity=".7"/>
          <line x1="92" y1={y} x2="110" y2={y} stroke="#333" strokeWidth="1" opacity=".4"/>
        </g>
      ))}
      {/* Boot colour overrides */}
      {bootI?.id==="boots_rubber"&&<>
        <rect x="19" y="179" width="34" height="26" rx="4.5" fill="#1a3a1a"/>
        <rect x="101" y="179" width="34" height="26" rx="4.5" fill="#1a3a1a"/>
        <ellipse cx="44" cy="202" rx="18" ry="7" fill="#1a3a1a" stroke="#111" strokeWidth="1.6"/>
        <ellipse cx="106" cy="202" rx="18" ry="7" fill="#1a3a1a" stroke="#111" strokeWidth="1.6"/>
      </>}
      {bootI?.id==="boots_rubber_tall"&&<>
        <rect x="18" y="162" width="36" height="44" rx="5" fill="#1a2a1a" stroke="#111" strokeWidth="2"/>
        <rect x="74" y="162" width="36" height="44" rx="5" fill="#1a2a1a" stroke="#111" strokeWidth="2"/>
        <ellipse cx="44" cy="202" rx="18" ry="7" fill="#1a2a1a" stroke="#111" strokeWidth="1.6"/>
        <ellipse cx="106" cy="202" rx="18" ry="7" fill="#1a2a1a" stroke="#111" strokeWidth="1.6"/>
      </>}
      {bootI?.id==="boots_leather"&&<>
        <rect x="19" y="179" width="34" height="26" rx="4.5" fill="#5C3317"/>
        <rect x="101" y="179" width="34" height="26" rx="4.5" fill="#5C3317"/>
        <ellipse cx="44" cy="202" rx="18" ry="7" fill="#4a2810" stroke="#111" strokeWidth="1.6"/>
        <ellipse cx="106" cy="202" rx="18" ry="7" fill="#4a2810" stroke="#111" strokeWidth="1.6"/>
      </>}
      {bootI?.id==="boots_winter"&&<>
        <rect x="16" y="172" width="40" height="8" rx="4" fill="#fff" opacity=".2" stroke="#ddd" strokeWidth=".6"/>
        <rect x="98" y="172" width="40" height="8" rx="4" fill="#fff" opacity=".2" stroke="#ddd" strokeWidth=".6"/>
      </>}
      {bootI?.id==="boots_wading"&&<>
        {[182,188,194,200].map(y=><g key={y}>
          <path d={`M19 ${y} Q30 ${y-1} 53 ${y}`} fill="none" stroke="#555" strokeWidth=".8" opacity=".4"/>
          <path d={`M101 ${y} Q112 ${y-1} 135 ${y}`} fill="none" stroke="#555" strokeWidth=".8" opacity=".4"/>
        </g>)}
      </>}

      {/* LEGS */}
      <rect x="40" y="142" width="36" height="40" rx="6" fill="#111" stroke="#111" strokeWidth="2"/>
      <rect x="41" y="143" width="34" height="39" rx="5.5" fill={bC}/>
      <rect x="41" y="143" width="11" height="39" rx="5.5" fill="#000" opacity=".16"/>
      <rect x="36" y="145" width="13" height="18" rx="5" fill="#fff" opacity=".07"/>
      <rect x="96" y="142" width="36" height="40" rx="6" fill="#111" stroke="#111" strokeWidth="2"/>
      <rect x="97" y="143" width="34" height="39" rx="5.5" fill={bC}/>
      <rect x="97" y="143" width="11" height="39" rx="5.5" fill="#000" opacity=".16"/>
      <rect x="92" y="145" width="13" height="18" rx="5" fill="#fff" opacity=".07"/>
      {/* Cargo pocket + knee patch */}
      <rect x="34" y="157" width="22" height="14" rx="2.5" fill="#000" opacity=".2" stroke="#0004" strokeWidth=".8"/>
      <rect x="34" y="157" width="22" height="2.5" rx="1.5" fill="#fff" opacity=".07"/>
      <rect x="34" y="169" width="22" height="10" rx="2" fill="#000" opacity=".18"/>
      <rect x="99" y="157" width="22" height="14" rx="2.5" fill="#000" opacity=".2" stroke="#0004" strokeWidth=".8"/>
      <rect x="99" y="157" width="22" height="2.5" rx="1.5" fill="#fff" opacity=".07"/>
      <rect x="99" y="169" width="22" height="10" rx="2" fill="#000" opacity=".18"/>
      {/* Wader bib override */}
      {(botI?.id==="bot_waders"||botI?.id==="bot_wader_pants"||botI?.id==="bot_chest_wader")&&<>
        <rect x="25" y="110" width="104" height="72" rx="9" fill={bC} opacity=".38" stroke="#111" strokeWidth="1.4"/>
        <line x1="43" y1="142" x2="40" y2="116" stroke={bC} strokeWidth="5" strokeLinecap="round" opacity=".9"/>
        <line x1="111" y1="142" x2="114" y2="116" stroke={bC} strokeWidth="5" strokeLinecap="round" opacity=".9"/>
        <rect x="43" y="115" width="68" height="6" rx="3" fill={bC} stroke="#111" strokeWidth="1"/>
      </>}
      {/* Belt */}
      <rect x="40" y="138" width="92" height="7" rx="3.5" fill="#111"/>
      <rect x="78" y="138" width="14" height="7" rx="2.5" fill="#555"/>
      <rect x="80" y="139.5" width="10" height="4" rx="1.5" fill="#333"/>

      {/* TORSO */}
      <rect x="22" y="96" width="126" height="48" rx="14" fill="#111" stroke="#111" strokeWidth="2"/>
      <rect x="23" y="97" width="124" height="46" rx="13" fill={tC}/>
      <rect x="23" y="97" width="32" height="46" rx="13" fill="#000" opacity=".16"/>
      <rect x="115" y="97" width="32" height="46" rx="13" fill="#000" opacity=".16"/>
      <ellipse cx="85" cy="108" rx="30" ry="7" fill="#fff" opacity=".06"/>
      {/* Zip down center */}
      <line x1="85" y1="97" x2="85" y2="138" stroke="#444" strokeWidth="2"/>
      <line x1="82" y1="97" x2="82" y2="138" stroke="#333" strokeWidth=".8" opacity=".6"/>
      <line x1="88" y1="97" x2="88" y2="138" stroke="#333" strokeWidth=".8" opacity=".6"/>
      <rect x="81.5" y="112" width="7" height="4.5" rx="1.2" fill="#666" stroke="#444" strokeWidth=".6"/>
      <rect x="82.5" y="113" width="5" height="2.5" rx=".8" fill="#888"/>
      {/* Ribbed waistband */}
      <rect x="22" y="131" width="126" height="14" rx="7" fill="#000" opacity=".4"/>
      {[133,136,139,142].map(y=><path key={y} d={`M15 ${y} Q77 ${y-1} 139 ${y}`} fill="none" stroke="#fff" strokeWidth=".5" opacity=".1"/>)}
      {/* Hoodie details */}
      <path d="M38 97 Q58 80 85 84 Q112 80 132 97" fill={tC} stroke="#111" strokeWidth="2"/>
      <path d="M40 97 Q60 82 85 86 Q110 82 130 97" fill={tC}/>
      <path d="M66 100 Q70 118 66 130" fill="none" stroke="#555" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="66" cy="131" r="3.5" fill="#333" stroke="#222" strokeWidth=".8"/>
      <path d="M104 100 Q108 118 112 130" fill="none" stroke="#555" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="112" cy="131" r="3.5" fill="#333" stroke="#222" strokeWidth=".8"/>
      {/* Chest pocket */}
      <rect x="32" y="104" width="26" height="18" rx="3" fill="#000" opacity=".25" stroke="#0004" strokeWidth=".8"/>
      {/* Top details overlay */}
      {topI?.id==="top_vest"&&<>
        <line x1="77" y1="97" x2="77" y2="145" stroke="#000" strokeWidth="1.2" opacity=".3"/>
        <rect x="24" y="104" width="26" height="10" rx="2" fill="#000" opacity=".2"/>
        <rect x="104" y="104" width="26" height="10" rx="2" fill="#000" opacity=".2"/>
      </>}
      {topI?.id==="top_flannel"&&<>
        {[104,112,120,128,136].map(y=><line key={y} x1="15" y1={y} x2="139" y2={y} stroke="#000" strokeWidth="2.5" opacity=".1"/>)}
        {[30,46,62,77,92,108,124].map(x=><line key={x} x1={x} y1="97" x2={x} y2="145" stroke="#000" strokeWidth="2.5" opacity=".1"/>)}
      </>}
      {topI?.id==="top_rain"&&<>
        <path d="M15 110 Q77 105 139 110" fill="none" stroke="#fff" strokeWidth="1.5" opacity=".16"/>
      </>}
      {topI?.id==="top_orange"&&<>
        <path d="M15 108 Q77 104 139 108" fill="none" stroke="#fff" strokeWidth="3" opacity=".25"/>
        <path d="M15 122 Q77 118 139 122" fill="none" stroke="#fff" strokeWidth="3" opacity=".25"/>
      </>}
      {topI?.id==="top_jersey"&&<>
        <text x="77" y="126" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="900" opacity=".2">47</text>
      </>}
      {topI?.id==="top_north_coat"&&<>
        {[104,112,120,128,136].map(y=><path key={y} d={`M15 ${y} Q77 ${y-1} 139 ${y}`} fill="none" stroke="#fff" strokeWidth=".5" opacity=".06"/>)}
        <rect x="24" y="104" width="28" height="14" rx="3" fill="#000" opacity=".25"/>
        <rect x="102" y="104" width="28" height="14" rx="3" fill="#000" opacity=".25"/>
      </>}
      {topI?.id==="top_rain_shell"&&<>
        <path d="M15 108 Q77 104 139 108" fill="none" stroke="#ff6600" strokeWidth="1.4" opacity=".35"/>
        <line x1="77" y1="97" x2="77" y2="145" stroke="#ff6600" strokeWidth="1" opacity=".5"/>
      </>}

      {/* ARMS */}
      {/* Left arm */}
      <path d="M23 106 Q4 116 3 140 Q3 156 18 163" fill="none" stroke="#111" strokeWidth="28" strokeLinecap="round"/>
      <path d="M15 106 Q-4 116 -5 140 Q-5 156 10 163" fill="none" stroke={tC}   strokeWidth="26" strokeLinecap="round"/>
      <path d="M-2 116 Q-6 132 -3 146" fill="none" stroke="#000" strokeWidth="7" strokeLinecap="round" opacity=".14"/>
      <ellipse cx="15" cy="162" rx="15" ry="6" fill="#000" opacity=".3"/>
      {/* Right arm */}
      <path d="M147 104 Q168 110 170 134 Q170 150 158 157" fill="none" stroke="#111" strokeWidth="28" strokeLinecap="round"/>
      <path d="M139 104 Q160 110 162 134 Q162 150 150 157" fill="none" stroke={tC}   strokeWidth="26" strokeLinecap="round"/>
      <path d="M160 112 Q164 128 161 142" fill="none" stroke="#000" strokeWidth="7" strokeLinecap="round" opacity=".14"/>
      <ellipse cx="160" cy="156" rx="14" ry="5.5" fill="#000" opacity=".3"/>

      {/* TACKLE BOX — hanging at side, hand gripping handle from top */}
      {/* Box body */}
      <rect x="-20" y="158" width="40" height="30" rx="4" fill="#111" stroke="#111" strokeWidth="1.8"/>
      <rect x="-19" y="159" width="38" height="28" rx="3.5" fill="#2255aa"/>
      <rect x="-19" y="159" width="38" height="15" rx="3.5" fill="#2a66cc"/>
      <line x1="-19" y1="174" x2="19" y2="174" stroke="#111" strokeWidth="1.8" opacity=".6"/>
      <rect x="-16" y="162" width="10" height="4" rx="1" fill="#fff" opacity=".15"/>
      <rect x="-4"  y="162" width="10" height="4" rx="1" fill="#fff" opacity=".15"/>
      <rect x="8"   y="162" width="10" height="4" rx="1" fill="#fff" opacity=".15"/>
      <rect x="-4"  y="171" width="12" height="4" rx="1.5" fill="#999" stroke="#666" strokeWidth=".6"/>
      <rect x="-3"  y="172" width="10" height="2.5" rx="1" fill="#bbb"/>
      {/* Handle arc above the box */}
      <path d="M-10 158 Q0 146 10 158" fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round"/>
      <path d="M-10 158 Q0 148 10 158" fill="none" stroke="#888" strokeWidth="2.8" strokeLinecap="round"/>

      {/* LEFT HAND — gripping handle, fingers curl DOWN over it */}
      {/* Palm facing viewer, wrapping the handle */}
      <rect x="-13" y="145" width="26" height="16" rx="7" fill="#111" stroke="#111" strokeWidth="1.5"/>
      <rect x="-12" y="146" width="24" height="14" rx="6" fill={skin}/>
      <ellipse cx="0" cy="149" rx="8" ry="3" fill="#fff" opacity=".14"/>
      {/* 4 fingers curling DOWN below the palm over the handle */}
      <path d="M-10 160 Q-12 168 -9 173" stroke="#111" strokeWidth="7.5" strokeLinecap="round" fill="none"/>
      <path d="M-10 160 Q-12 168 -9 173" stroke={skin}  strokeWidth="6.5" strokeLinecap="round" fill="none"/>
      <path d="M-4  160 Q-5  169 -2  174" stroke="#111" strokeWidth="7.5" strokeLinecap="round" fill="none"/>
      <path d="M-4  160 Q-5  169 -2  174" stroke={skin}  strokeWidth="6.5" strokeLinecap="round" fill="none"/>
      <path d="M2   160 Q2   169  5  174" stroke="#111" strokeWidth="7.5" strokeLinecap="round" fill="none"/>
      <path d="M2   160 Q2   169  5  174" stroke={skin}  strokeWidth="6.5" strokeLinecap="round" fill="none"/>
      <path d="M8   160 Q9   168 11  173" stroke="#111" strokeWidth="7"   strokeLinecap="round" fill="none"/>
      <path d="M8   160 Q9   168 11  173" stroke={skin}  strokeWidth="6"   strokeLinecap="round" fill="none"/>
      {/* Knuckle line across top of fingers */}
      <path d="M-10 161 Q0 159 9 161" fill="none" stroke="#000" strokeWidth="1" opacity=".25"/>
      {/* Thumb sticking out to the LEFT of the palm */}
      <path d="M-12 150 Q-20 152 -20 160" stroke="#111" strokeWidth="9"   strokeLinecap="round" fill="none"/>
      <path d="M-12 150 Q-20 152 -20 160" stroke={skin}  strokeWidth="7.5" strokeLinecap="round" fill="none"/>
      <path d="M-12 150 Q-20 152 -20 160" stroke="#000" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity=".25"/>

      {/* Right hand drawn with rod at end */}

      {/* NECK */}
      <rect x="72" y="84" width="28" height="18" rx="10" fill="#111" stroke="#111" strokeWidth="2"/>
      <rect x="73" y="85" width="26" height="17" rx="9" fill={skin}/>
      <rect x="73" y="85" width="10" height="17" rx="9" fill="#000" opacity=".1"/>

      {/* HEAD */}
      <ellipse cx="86" cy="50" rx="46" ry="50" fill="#111" stroke="#111" strokeWidth="2.5"/>
      <ellipse cx="78" cy="50" rx="44" ry="48" fill={skin}/>
      <ellipse cx="48" cy="50" rx="16" ry="42" fill="#000" opacity=".09"/>
      <ellipse cx="124" cy="50" rx="16" ry="42" fill="#000" opacity=".09"/>
      <ellipse cx="86" cy="84" rx="26" ry="10" fill="#000" opacity=".08"/>
      <ellipse cx="76" cy="28" rx="16" ry="11" fill="#fff" opacity=".1"/>
      <ellipse cx="60" cy="60" rx="11" ry="6" fill="#d4706a" opacity=".14"/>
      <ellipse cx="112" cy="60" rx="11" ry="6" fill="#d4706a" opacity=".14"/>

      {/* EARS */}
      <ellipse cx="41" cy="52" rx="8" ry="10" fill="#111" stroke="#111" strokeWidth="1.8"/>
      <ellipse cx="41" cy="52" rx="6.5" ry="8.5" fill={skin}/>
      <ellipse cx="41" cy="52" rx="3.5" ry="5" fill={skinD} opacity=".4"/>
      <ellipse cx="131" cy="52" rx="8" ry="10" fill="#111" stroke="#111" strokeWidth="1.8"/>
      <ellipse cx="131" cy="52" rx="6.5" ry="8.5" fill={skin}/>
      <ellipse cx="131" cy="52" rx="3.5" ry="5" fill={skinD} opacity=".4"/>

      {/* HAIR */}
      {hasHat&&<>
        <ellipse cx="42" cy="44" rx="8" ry="16" fill={hair} stroke="#111" strokeWidth="1.4"/>
        <ellipse cx="130" cy="44" rx="8" ry="16" fill={hair} stroke="#111" strokeWidth="1.4"/>
      </>}
      {!hasHat&&<>
        <ellipse cx="86" cy="14" rx="44" ry="20" fill="#111"/>
        <ellipse cx="78" cy="14" rx="42" ry="18" fill={hair}/>
        <ellipse cx="42" cy="34" rx="8" ry="18" fill={hair} stroke="#111" strokeWidth="1.4"/>
        <ellipse cx="130" cy="34" rx="8" ry="18" fill={hair} stroke="#111" strokeWidth="1.4"/>
        <path d="M46 12 Q62 6 82 10" stroke="#fff" strokeWidth="2" fill="none" opacity=".09" strokeLinecap="round"/>
      </>}

      {/* EYEBROWS */}
      <path d="M58 30 Q66 26 73 30" fill="none" stroke="#111" strokeWidth="4"   strokeLinecap="round"/>
      <path d="M50 30 Q58 26 65 30" fill="none" stroke={hair==="#EEEEEE"||hair==="#fff"?"#888":hair} strokeWidth="3" strokeLinecap="round"/>
      <path d="M99 30 Q106 26 114 30" fill="none" stroke="#111" strokeWidth="4"   strokeLinecap="round"/>
      <path d="M91 30 Q98 26 106 30" fill="none" stroke={hair==="#EEEEEE"||hair==="#fff"?"#888":hair} strokeWidth="3" strokeLinecap="round"/>

      {/* EYES */}
      <ellipse cx="65" cy="46" rx="12" ry="11" fill="#111"/>
      <ellipse cx="57" cy="46" rx="11" ry="10" fill="#fff"/>
      <ellipse cx="65" cy="47" rx="7"  ry="7.5" fill="#5a3010"/>
      <ellipse cx="57" cy="47" rx="4.2" ry="5"  fill="#0a0808"/>
      <ellipse cx="57" cy="47" rx="7"  ry="7.5" fill="none" stroke="#3a1a00" strokeWidth="1"/>
      <ellipse cx="60" cy="41" rx="4"  ry="4"   fill="#fff" opacity=".92"/>
      <ellipse cx="68" cy="52" rx="2"  ry="1.6" fill="#fff" opacity=".5"/>
      <path d="M53 36 Q65 32 77 36" fill="#111" stroke="#111" strokeWidth="3.5" strokeLinecap="round"/>
      <path d="M53 55 Q65 59 77 55" fill="none" stroke="#111" strokeWidth="1.6" strokeLinecap="round" opacity=".4"/>

      <ellipse cx="107" cy="46" rx="12" ry="11" fill="#111"/>
      <ellipse cx="99" cy="46" rx="11" ry="10" fill="#fff"/>
      <ellipse cx="107" cy="47" rx="7"  ry="7.5" fill="#5a3010"/>
      <ellipse cx="99" cy="47" rx="4.2" ry="5"  fill="#0a0808"/>
      <ellipse cx="99" cy="47" rx="7"  ry="7.5" fill="none" stroke="#3a1a00" strokeWidth="1"/>
      <ellipse cx="102" cy="41" rx="4"  ry="4"   fill="#fff" opacity=".92"/>
      <ellipse cx="110" cy="52" rx="2" ry="1.6" fill="#fff" opacity=".5"/>
      <path d="M95 36 Q107 32 119 36" fill="#111" stroke="#111" strokeWidth="3.5" strokeLinecap="round"/>
      <path d="M95 55 Q107 59 119 55" fill="none" stroke="#111" strokeWidth="1.6" strokeLinecap="round" opacity=".4"/>

      {/* NOSE */}
      <path d="M81 64 Q86 70 91 64" fill="none" stroke={skinD} strokeWidth="2.2" strokeLinecap="round"/>
      <ellipse cx="81.5" cy="64.5" rx="2" ry="1.3" fill={skinD} opacity=".6"/>
      <ellipse cx="90.5" cy="64.5" rx="2" ry="1.3" fill={skinD} opacity=".6"/>

      {/* SMILE */}
      <path d="M68 75 Q86 88 104 75" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round"/>
      <path d="M68 75 Q86 85 104 75 Q86 84 68 75" fill="#fff" opacity=".9"/>
      <path d="M69 78 Q86 83 103 78" fill={skinD} opacity=".3"/>
      <path d="M66 74 Q63 68 64 64" fill="none" stroke={skinD} strokeWidth="1.8" strokeLinecap="round" opacity=".5"/>
      <path d="M106 74 Q109 68 108 64" fill="none" stroke={skinD} strokeWidth="1.8" strokeLinecap="round" opacity=".5"/>

      {/* HATS */}
      {(av.hat==="hat_cap_blue"||av.hat==="hat_cap_red"||av.hat==="hat_autumn_cap")&&<g>
        <ellipse cx="78" cy="14" rx="48" ry="13" fill="#111"/>
        <rect x="31" y="4" width="94" height="20" rx="9" fill="#111"/>
        <rect x="32" y="5" width="92" height="18" rx="8" fill={av.hat==="hat_autumn_cap"?"#8B3A0A":hC}/>
        {av.hat==="hat_autumn_cap"&&<>
          <rect x="70" y="5" width="54" height="18" rx="8" fill="#c8a060" opacity=".85"/>
          {[8,12,16,20].map(y=><line key={y} x1="71" y1={y} x2="123" y2={y} stroke="#a07830" strokeWidth=".7" opacity=".4"/>)}
        </>}
        <line x1="78" y1="5" x2="78" y2="23" stroke="#000" strokeWidth="1.2" opacity=".25"/>
        <line x1="60" y1="5" x2="57" y2="23" stroke="#000" strokeWidth=".8" opacity=".2"/>
        <line x1="96" y1="5" x2="99" y2="23" stroke="#000" strokeWidth=".8" opacity=".2"/>
        <path d="M26 22 Q48 32 78 31 Q108 32 130 22 Q108 29 78 28 Q48 29 26 22 Z" fill="#111"/>
        <path d="M26 22 Q48 30 78 29 Q108 30 130 22 Q108 27 78 26 Q48 27 26 22 Z" fill={av.hat==="hat_autumn_cap"?"#6B2808":hC} style={{filter:"brightness(.78)"}}/>
        <path d="M42 7 Q62 4 96 7" stroke="#fff" strokeWidth="2" fill="none" opacity=".15" strokeLinecap="round"/>
        <circle cx="78" cy="13" r="5" fill="#fff" opacity=".07"/>
        {/* Hair poking out under bill */}
        <path d="M40 22 Q52 18 60 22 Q68 16 76 20" fill={hair} stroke="#111" strokeWidth="1"/>
        <path d="M40 22 Q52 20 60 23 Q66 18 74 22" fill={hair}/>
      </g>}
      {av.hat==="hat_trucker"&&<g>
        <rect x="30" y="4" width="96" height="20" rx="9" fill="#111"/>
        <rect x="31" y="5" width="44" height="18" rx="8" fill={hC}/>
        <rect x="75" y="5" width="50" height="18" rx="8" fill="#ddd" opacity=".88"/>
        {[8,12,16,20].map(y=><line key={y} x1="76" y1={y} x2="124" y2={y} stroke="#aaa" strokeWidth=".7" opacity=".4"/>)}
        {[78,84,90,96,102,108,114,120].map(x=><line key={x} x1={x} y1="5" x2={x} y2="23" stroke="#aaa" strokeWidth=".6" opacity=".35"/>)}
        <path d="M26 23 Q48 33 78 32 Q108 33 130 23 Q108 30 78 29 Q48 30 26 23 Z" fill="#111"/>
        <path d="M26 23 Q48 31 78 30 Q108 31 130 23 Q108 28 78 27 Q48 28 26 23 Z" fill={hC} style={{filter:"brightness(.8)"}}/>
        <path d="M38 8 Q54 5 72 8" stroke="#fff" strokeWidth="1.8" fill="none" opacity=".18" strokeLinecap="round"/>
        <path d="M40 22 Q52 18 62 22" fill={hair} stroke="#111" strokeWidth="1"/>
      </g>}
      {av.hat==="hat_bucket"&&<g>
        <ellipse cx="78" cy="26" rx="54" ry="12" fill="#111"/>
        <rect x="34" y="4" width="88" height="26" rx="14" fill="#111"/>
        <rect x="35" y="5" width="86" height="24" rx="13" fill={hC}/>
        <ellipse cx="78" cy="27" rx="52" ry="10" fill={hC} style={{filter:"brightness(.84)"}}/>
        <path d="M42 8 Q62 4 98 8" stroke="#fff" strokeWidth="2" fill="none" opacity=".16" strokeLinecap="round"/>
        {[10,15,20,25].map(y=><path key={y} d={`M38 ${y} Q78 ${y-2} 118 ${y}`} stroke="#000" strokeWidth=".7" fill="none" opacity=".1"/>)}
      </g>}
      {av.hat==="hat_toque"&&<g>
        <rect x="32" y="-4" width="92" height="36" rx="18" fill="#111"/>
        <rect x="33" y="-3" width="90" height="34" rx="17" fill={hC}/>
        {[38,48,58,68,78,88,98,108,118].map(x=><line key={x} x1={x} y1="-3" x2={x} y2="31" stroke="#fff" strokeWidth="1.5" opacity=".1"/>)}
        <rect x="32" y="26" width="92" height="8" rx="4" fill="#000" opacity=".22"/>
        <circle cx="78" cy="-3" r="11" fill="#111"/>
        <circle cx="78" cy="-3" r="10" fill="#fff" opacity=".65"/>
        <circle cx="78" cy="-3" r="7" fill={hC}/>
        <path d="M46 4 Q62 0 96 4" stroke="#fff" strokeWidth="2" fill="none" opacity=".16" strokeLinecap="round"/>
      </g>}
      {av.hat==="hat_heritage"&&<g>
        <rect x="32" y="-4" width="92" height="36" rx="18" fill="#111"/>
        <rect x="33" y="-3" width="90" height="34" rx="17" fill="#c0392b"/>
        {[38,48,58,68,78,88,98,108,118].map(x=><line key={x} x1={x} y1="-3" x2={x} y2="31" stroke="#fff" strokeWidth="1.5" opacity=".1"/>)}
        {[4,10,16,22].map(y=><path key={y} d={`M34 ${y} Q78 ${y-1} 122 ${y}`} stroke="#a02020" strokeWidth="1.2" fill="none" opacity=".28"/>)}
        <rect x="32" y="26" width="92" height="8" rx="4" fill="#a02020" opacity=".5"/>
        <circle cx="78" cy="-3" r="13" fill="#111"/>
        <circle cx="78" cy="-3" r="12" fill="#e74c3c" opacity=".85"/>
        <circle cx="78" cy="-3" r="8" fill="#c0392b"/>
        <circle cx="74" cy="-6" r="3" fill="#fff" opacity=".18"/>
        <ellipse cx="34" cy="35" rx="8" ry="16" fill={hair} stroke="#111" strokeWidth="1.4"/>
        <ellipse cx="122" cy="35" rx="8" ry="16" fill={hair} stroke="#111" strokeWidth="1.4"/>
      </g>}
      {av.hat==="hat_cowboy"&&<g>
        <ellipse cx="78" cy="30" rx="64" ry="12" fill="#111"/>
        <ellipse cx="78" cy="29" rx="62" ry="11" fill={hC} style={{filter:"brightness(.8)"}}/>
        <rect x="40" y="2" width="76" height="30" rx="14" fill="#111"/>
        <rect x="41" y="3" width="74" height="28" rx="13" fill={hC}/>
        <path d="M41 14 Q78 10 115 14" fill="none" stroke="#000" strokeWidth="3" opacity=".2"/>
        <rect x="41" y="27" width="74" height="6" rx="3" fill="#000" opacity=".28"/>
        <path d="M48 5 Q62 2 98 5" stroke="#fff" strokeWidth="2" fill="none" opacity=".18" strokeLinecap="round"/>
        <path d="M16 29 Q46 24 78 24 Q110 24 140 29" stroke="#fff" strokeWidth=".8" fill="none" opacity=".12"/>
      </g>}
      {av.hat==="hat_beanie"&&<g>
        <rect x="30" y="-4" width="96" height="36" rx="18" fill="#111"/>
        <rect x="31" y="-3" width="94" height="34" rx="17" fill={hC}/>
        {[36,46,56,66,78,90,100,110,120].map(x=><line key={x} x1={x} y1="-3" x2={x} y2="31" stroke="#fff" strokeWidth="1.8" opacity=".1"/>)}
        <rect x="30" y="26" width="96" height="8" rx="4" fill="#000" opacity=".2"/>
        <circle cx="78" cy="-3" r="8" fill="#fff" opacity=".45"/>
        <circle cx="78" cy="-3" r="5.5" fill={hC}/>
        <path d="M44 4 Q62 0 104 4" stroke="#fff" strokeWidth="2" fill="none" opacity=".16" strokeLinecap="round"/>
      </g>}
      {av.hat==="hat_visor"&&<g>
        <rect x="32" y="18" width="92" height="12" rx="6" fill="#111"/>
        <rect x="33" y="19" width="90" height="10" rx="5" fill={hC}/>
        <path d="M24 28 Q50 40 78 38 Q106 40 132 28 Q106 36 78 34 Q50 36 24 28 Z" fill="#111"/>
        <path d="M24 28 Q50 38 78 36 Q106 38 132 28 Q106 34 78 32 Q50 34 24 28 Z" fill={hC} style={{filter:"brightness(.82)"}}/>
        <path d="M40 21 Q62 18 106 21" stroke="#fff" strokeWidth="1" fill="none" opacity=".18"/>
      </g>}
      {av.hat==="hat_legend"&&<g>
        <rect x="32" y="10" width="92" height="22" rx="9" fill="#111"/>
        <rect x="33" y="11" width="90" height="20" rx="8" fill="#C4A35A"/>
        <ellipse cx="78" cy="11" rx="48" ry="10" fill="#C4A35A" stroke="#111" strokeWidth="1.5"/>
        <polygon points="50,11 56,0 62,11" fill="#C4A35A" stroke="#111" strokeWidth="1.2"/>
        <polygon points="72,11 78,-2 84,11" fill="#FFD700" stroke="#111" strokeWidth="1.2"/>
        <polygon points="94,11 100,0 106,11" fill="#C4A35A" stroke="#111" strokeWidth="1.2"/>
        <circle cx="78" cy="0" r="6" fill="#ff4444" stroke="#111" strokeWidth="1"/>
        <ellipse cx="78" cy="-.5" rx="3.5" ry="2.5" fill="#ff9999"/>
        <circle cx="56" cy="3" r="4" fill="#4488ff" stroke="#111" strokeWidth=".9"/>
        <circle cx="100" cy="3" r="4" fill="#44cc44" stroke="#111" strokeWidth=".9"/>
        <path d="M38 18 Q60 14 96 18" stroke="#FFD700" strokeWidth="1.2" fill="none" opacity=".5"/>
        <path d="M44 15 Q62 12 104 15" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".18" strokeLinecap="round"/>
      </g>}

      {/* ── ROD drawn LAST — always in front ── */}
      {showRod&&<g>
        {/* Cork grip */}
        <rect x="128" y="126" width="10" height="24" rx="5" fill="#3a2008" stroke="#111" strokeWidth="1.5"/>
        <rect x="129" y="127" width="8"  height="22" rx="4" fill="#6a4010"/>
        {[131,136,141,146].map(y=><line key={y} x1="129" y1={y} x2="137" y2={y} stroke="#2a1008" strokeWidth=".7" opacity=".5"/>)}
        {/* Reel */}
        <rect x="123" y="110" width="18" height="14" rx="3.5" fill="#1a1a1a" stroke="#111" strokeWidth="1.5"/>
        <rect x="124" y="111" width="16" height="12" rx="3"   fill="#2a2a2a"/>
        <ellipse cx="132" cy="117" rx="7"   ry="6"   fill="#3a3a3a" stroke="#111" strokeWidth="1"/>
        <ellipse cx="132" cy="117" rx="4.5" ry="4"   fill="#555"/>
        <ellipse cx="132" cy="117" rx="2.2" ry="2"   fill="#c0392b"/>
        <circle  cx="132" cy="117" r="1"    fill="#eee"/>
        {/* Bail arm */}
        <path d="M139 113 Q146 109 148 117 Q146 125 139 121" fill="none" stroke="#777" strokeWidth="1.6" strokeLinecap="round"/>
        <circle cx="148" cy="117" r="2.5" fill="#666" stroke="#444" strokeWidth=".7"/>
        {/* Reel foot */}
        <rect x="126" y="123" width="14" height="5" rx="2" fill="#111"/>
        {/* Rod blank — tall, slightly angled, in FRONT */}
        <line x1="132" y1="108" x2="110" y2="8"  stroke="#111" strokeWidth="6"   strokeLinecap="round"/>
        <line x1="132" y1="108" x2="110" y2="8"  stroke="#2a2a2a" strokeWidth="4.5" strokeLinecap="round"/>
        <line x1="132" y1="108" x2="110" y2="8"  stroke="#fff"   strokeWidth=".9" strokeLinecap="round" opacity=".18"/>
        {/* Tip */}
        <line x1="110" y1="8"  x2="108" y2="2"   stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round"/>
        {/* Guides */}
        {[[131,96],[128,80],[124,64],[120,48],[116,34],[112,20]].map(([x,y],i)=>(
          <g key={i}>
            <ellipse cx={x} cy={y} rx="3.2" ry="2" fill="none" stroke="#111" strokeWidth="1.8"/>
            <ellipse cx={x} cy={y} rx="3.2" ry="2" fill="none" stroke="#ccc" strokeWidth="1"/>
          </g>
        ))}
        {/* Line from tip going to the RIGHT side (not left) */}
        <path d="M108 2 Q128 20 148 42 Q160 58 158 78" fill="none" stroke="#ddd" strokeWidth="1" opacity=".65"/>
        {/* Lure/bobber at end */}
        <ellipse cx="158" cy="81" rx="5"   ry="3.5" fill="#c0392b" stroke="#111" strokeWidth="1"/>
        <ellipse cx="158" cy="80" rx="5"   ry="1.8" fill="#fff" opacity=".85"/>
        <line   x1="158" y1="77" x2="158" y2="73"  stroke="#555" strokeWidth="1"/>
      </g>}

      {/* RIGHT HAND OVER ROD GRIP */}
      <rect x="122" y="122" width="24" height="22" rx="9" fill="#111"/>
      <rect x="123" y="123" width="22" height="20" rx="8" fill={skin}/>
      <ellipse cx="131" cy="127" rx="8" ry="3.5" fill="#fff" opacity=".15"/>
      {/* 4 curved fingers wrapping left around the grip */}
      {[124,129,134,139].map((y,i)=>(
        <g key={y}>
          <path d={`M122 ${y} Q113 ${y+2} 114 ${y+7}`} stroke="#111" strokeWidth="9"   strokeLinecap="round" fill="none"/>
          <path d={`M122 ${y} Q113 ${y+2} 114 ${y+7}`} stroke={skin}  strokeWidth="7.5" strokeLinecap="round" fill="none"/>
        </g>
      ))}
      {/* Thumb going over the rod on the right side */}
      <path d="M144 124 Q152 130 144 138" stroke="#111" strokeWidth="10"  strokeLinecap="round" fill="none"/>
      <path d="M144 124 Q152 130 144 138" stroke={skin}  strokeWidth="8.5" strokeLinecap="round" fill="none"/>
      {/* Knuckle lines */}
      {[124,129,134,139].map(y=>(
        <path key={y} d={`M122 ${y} Q113 ${y+2} 114 ${y+7}`} stroke="#000" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity=".25"/>
      ))}

    </svg>
  );
}

const ISX={width:"100%",background:"#0d1f2d",border:`1px solid ${T.border}`,color:T.text,padding:"9px 12px",borderRadius:10,fontSize:13,boxSizing:"border-box",outline:"none"};
const selSx={...ISX,cursor:"pointer"};
function Field({label,children,style:s}){return <div style={{marginBottom:12,...(s||{})}}>{label&&<div style={{color:T.muted,fontSize:11,letterSpacing:".08em",textTransform:"uppercase",marginBottom:4}}>{label}</div>}{children}</div>;}
function TI({label,...p}){return <Field label={label}><input {...p} style={{...ISX,...(p.style||{})}}/></Field>;}
function PwI({label,...p}){const[sh,setSh]=useState(false);return <Field label={label}><div style={{position:"relative"}}><input {...p} type={sh?"text":"password"} style={{...ISX,paddingRight:44}}/><button type="button" onClick={()=>setSh(v=>!v)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:T.muted,cursor:"pointer",fontSize:11}}>{sh?"Hide":"Show"}</button></div></Field>;}
function ErrBox({msg}){if(!msg)return null;return <div style={{color:T.danger,fontSize:12,marginBottom:10,padding:"8px 12px",background:`rgba(${rgb(T.danger)},.1)`,borderRadius:8,border:glowBorder(T.danger,.3)}}>{msg}</div>;}
function OkBox({msg}){if(!msg)return null;return <div style={{color:T.accentD,fontSize:12,marginBottom:10,padding:"8px 12px",background:`rgba(${rgb(T.accentD)},.08)`,borderRadius:8,border:glowBorder(T.accentD,.25)}}>{msg}</div>;}
function PBtn({children,disabled,onClick,style:s,color}){const c=color||T.accent;return <button className="btn-press" onClick={onClick} disabled={disabled} style={{background:`linear-gradient(135deg,${c},${c}aa)`,color:"#000",border:"none",borderRadius:10,padding:"10px 18px",fontWeight:700,fontSize:13,cursor:disabled?"not-allowed":"pointer",opacity:disabled?.5:1,transition:"opacity .15s,filter .1s",...(s||{})}}>{children}</button>;}
function GBtn({children,onClick,style:s}){return <button onClick={onClick} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:10,padding:"10px 18px",fontWeight:600,fontSize:13,cursor:"pointer",...(s||{})}}>{children}</button>;}
function Pill({children,color,small}){const c=color||T.accent;return <span style={{background:`rgba(${rgb(c)},.12)`,border:glowBorder(c,.35),borderRadius:20,padding:small?"2px 8px":"4px 12px",fontSize:small?10:12,color:c,fontWeight:700,display:"inline-block",lineHeight:1.4}}>{children}</span>;}
function Coin({n}){return <span style={{background:`rgba(${rgb(T.accentC)},.12)`,border:glowBorder(T.accentC,.3),borderRadius:20,padding:"4px 10px",fontSize:12,color:T.accentC,fontWeight:700}}>🪙 {fmtCoins(n)}</span>;}
function SRow({label,value,color}){return <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${T.border}`}}><span style={{color:T.muted,fontSize:12,letterSpacing:".01em"}}>{label}</span><span style={{color:color||T.text,fontSize:13,fontWeight:600}}>{value}</span></div>;}
function Card({children,style:s,glow,hover,anim}){return <div className={`${hover?"card-hover":""} ${anim?"anim-fade-up":""}`} style={{background:T.card,border:glow?glowBorder(glow):(`1px solid ${T.border}`),borderRadius:14,padding:18,boxShadow:glow?glowBox(glow):"none",transition:"border-color .2s ease",...(s||{})}}>{children}</div>;}
function RankBadge({score,large}){
  const rank=getRank(score);
  const next=RANKS.find(r=>r.min>score);
  const pct=next?Math.min(100,((score-rank.min)/(rank.max-rank.min))*100):100;
  return(
    <div style={{textAlign:"center"}}>
      <div style={{display:"inline-flex",flexDirection:"column",alignItems:"center",gap:4,background:`rgba(${rgb(rank.color)},.08)`,border:`2px solid ${rank.color}`,borderRadius:16,padding:large?"18px 24px":"8px 14px",boxShadow:glowBox(rank.color,.3)}}>
        <div style={{fontSize:large?36:22}}>{rank.icon}</div>
        <div style={{color:rank.color,fontWeight:700,fontSize:large?15:10,letterSpacing:".05em"}}>{rank.name}</div>
        <div style={{color:T.muted,fontSize:10}}>{score.toLocaleString()} pts</div>
      </div>
      {large&&next&&<div style={{marginTop:10}}>
        <div style={{height:5,background:T.border,borderRadius:3,overflow:"hidden"}}>
          <div style={{height:"100%",width:`${pct}%`,background:`linear-gradient(90deg,${rank.color},${T.accent})`,borderRadius:3}}/>
        </div>
        <div style={{color:T.muted,fontSize:10,marginTop:3}}>{(next.min-score).toLocaleString()} pts to {next.name}</div>
      </div>}
    </div>
  );
}

function XPFloat({amount, color, onDone}){
  useEffect(()=>{const t=setTimeout(onDone,900);return()=>clearTimeout(t);},[]);
  return(
    <div style={{position:"fixed",bottom:80,right:32,zIndex:9999,pointerEvents:"none",
      animation:"xpFloat .9s cubic-bezier(.22,1,.36,1) forwards",
      color:color||T.accentC,fontWeight:800,fontSize:22,textShadow:`0 0 20px currentColor`,
      display:"flex",alignItems:"center",gap:6}}>
      🪙 +{amount}
    </div>
  );
}

const CONFETTI_COLORS=["#00d4ff","#ffd166","#ff6b9d","#06ffa5","#a78bfa","#ff6b6b","#FFD700"];
function ConfettiBurst({onDone}){
  const pieces=Array.from({length:22},(_,i)=>({
    id:i, color:CONFETTI_COLORS[i%CONFETTI_COLORS.length],
    left:20+Math.random()*60, delay:Math.random()*.4,
    size:6+Math.random()*8, rotate:Math.random()*360,
  }));
  useEffect(()=>{const t=setTimeout(onDone,1400);return()=>clearTimeout(t);},[]);
  return(
    <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:9998,overflow:"hidden"}}>
      {pieces.map(p=>(
        <div key={p.id} style={{
          position:"absolute",top:"-5%",left:`${p.left}%`,
          width:p.size,height:p.size,
          background:p.color,borderRadius:p.id%3===0?"50%":"2px",
          animation:`confettiFall 1.2s cubic-bezier(.22,1,.36,1) ${p.delay}s forwards`,
          transform:`rotate(${p.rotate}deg)`,opacity:0,
        }}/>
      ))}
    </div>
  );
}

function RankUpBanner({rank,onDone}){
  useEffect(()=>{const t=setTimeout(onDone,4000);return()=>clearTimeout(t);},[]);
  return(
    <div style={{position:"fixed",inset:0,display:"flex",alignItems:"center",justifyContent:"center",zIndex:9997,pointerEvents:"none"}}>
      <div style={{textAlign:"center",animation:"scaleInBounce .6s cubic-bezier(.22,1,.36,1) forwards"}}>
        <div style={{fontSize:72,marginBottom:8,animation:"rankUp 1s ease .3s both",display:"inline-block"}}>{rank.icon}</div>
        <div style={{color:rank.color,fontSize:13,fontWeight:700,letterSpacing:".2em",textTransform:"uppercase",textShadow:`0 0 30px ${rank.color}`,marginBottom:6}}>Rank Up!</div>
        <div style={{color:"#fff",fontSize:36,fontWeight:900,letterSpacing:"-.01em",textShadow:`0 0 40px ${rank.color}`}}>{rank.name}</div>
        <div style={{color:rank.color,fontSize:14,marginTop:8,opacity:.85}}>+🪙 {rank.coinsOnUnlock} coins earned</div>
      </div>
    </div>
  );
}

function Skeleton({w="100%",h=16,br=6,style:s}){
  return <div className="skeleton" style={{width:w,height:h,borderRadius:br,...(s||{})}}/>;
}
function SkeletonCard(){
  return(
    <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:18}}>
      <div style={{display:"flex",gap:12,marginBottom:12}}>
        <Skeleton w={52} h={40} br={8}/>
        <div style={{flex:1}}><Skeleton h={14} br={4} style={{marginBottom:6}}/><Skeleton w="60%" h={10} br={4}/></div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <Skeleton h={10} br={4}/><Skeleton h={10} br={4}/>
        <Skeleton h={10} br={4}/><Skeleton h={10} br={4}/>
      </div>
    </div>
  );
}

function UnlockReveal({icon,name,onDone}){
  useEffect(()=>{const t=setTimeout(onDone,2200);return()=>clearTimeout(t);},[]);
  return(
    <div onClick={onDone} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.65)",backdropFilter:"blur(4px)",zIndex:9996,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:80,marginBottom:12,display:"inline-block",animation:"unlockReveal .6s cubic-bezier(.22,1,.36,1) forwards"}}>{icon}</div>
        <div style={{color:T.accentC,fontWeight:800,fontSize:15,letterSpacing:".15em",textTransform:"uppercase",marginBottom:6,animation:"fadeUp .4s ease .3s both"}}>Unlocked!</div>
        <div style={{color:"#fff",fontSize:24,fontWeight:700,animation:"fadeUp .4s ease .45s both"}}>{name}</div>
        <div style={{color:T.muted,fontSize:12,marginTop:16,animation:"fadeUp .4s ease .6s both"}}>tap to continue</div>
      </div>
    </div>
  );
}

function AchievementPopup({achievement,onClose}){
  const[visible,setVisible]=useState(true);
  useEffect(()=>{
    const t=setTimeout(()=>{setVisible(false);setTimeout(onClose,350);},5000);
    return()=>clearTimeout(t);
  },[]);
  const dismiss=()=>{setVisible(false);setTimeout(onClose,350);};
  return(
    <div style={{position:"fixed",top:80,right:24,zIndex:9999,maxWidth:340,
      animation:visible?"slideInRight .45s cubic-bezier(.22,1,.36,1) forwards":"slideOutRight .35s ease forwards",
      filter:`drop-shadow(0 0 24px rgba(${rgb(T.accentC)},.45))`}}>
      <style>{`
        @keyframes slideInRight{from{transform:translateX(110%);opacity:0}to{transform:translateX(0);opacity:1}}
        @keyframes slideOutRight{from{transform:translateX(0);opacity:1}to{transform:translateX(110%);opacity:0}}
        @keyframes achieveBounce{0%{transform:scale(1)}30%{transform:scale(1.3) rotate(-10deg)}65%{transform:scale(.94) rotate(5deg)}100%{transform:scale(1) rotate(0)}}
        @keyframes progressShrink{from{transform:scaleX(1)}to{transform:scaleX(0)}}
        @keyframes shimmerSlide{0%{background-position:-200% 0}100%{background-position:200% 0}}
      `}</style>
      <div style={{background:"linear-gradient(135deg,#111a2e,#0d2010)",border:`2px solid rgba(${rgb(T.accentC)},.55)`,borderRadius:18,padding:"16px 18px",position:"relative",overflow:"hidden"}}>
        {/* Top shimmer bar */}
        <div style={{position:"absolute",top:0,left:0,right:0,height:2,background:`linear-gradient(90deg,transparent 0%,${T.accentC} 50%,transparent 100%)`,backgroundSize:"200% 100%",animation:"shimmerSlide 1.8s ease infinite"}}/>
        <div style={{display:"flex",gap:14,alignItems:"flex-start"}}>
          <div style={{fontSize:40,flexShrink:0,display:"inline-block",animation:"achieveBounce .65s cubic-bezier(.22,1,.36,1) .05s both"}}>{achievement.icon}</div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{color:T.accentC,fontSize:10,fontWeight:800,letterSpacing:".12em",textTransform:"uppercase",marginBottom:4}}>🎉 Achievement Unlocked!</div>
            <div style={{color:T.text,fontWeight:800,fontSize:16,marginBottom:3,letterSpacing:"-.01em"}}>{achievement.name}</div>
            <div style={{color:T.muted,fontSize:12,lineHeight:1.5,marginBottom:10}}>{achievement.desc}</div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <Pill color={T.accentC}>+🪙 {achievement.coins} coins</Pill>
              <button onClick={dismiss} style={{background:"none",border:"none",color:T.dim,cursor:"pointer",fontSize:16,padding:"2px 6px",lineHeight:1}}>✕</button>
            </div>
          </div>
        </div>
        {/* Auto-dismiss progress bar */}
        <div style={{position:"absolute",bottom:0,left:0,right:0,height:2,background:`rgba(${rgb(T.accentC)},.15)`}}>
          <div style={{height:"100%",background:T.accentC,transformOrigin:"left",animation:"progressShrink 5s linear forwards",borderRadius:2}}/>
        </div>
      </div>
    </div>
  );
}

function AuthScreen({onLogin}){
  const[mode,setMode]=useState("login");
  const[f,setF]=useState({email:"",password:"",username:"",confirm:"",location:"",province:"MB",bio:""});
  const[err,setErr]=useState("");
  const[busy,setBusy]=useState(false);
  const up=(k,v)=>{setF(p=>({...p,[k]:v}));setErr("");};

  async function login(){
    setBusy(true);
    setErr("");
    try {
      // First check the user index (stored users)
      const index = await loadUserIndex();
      const found = index.find(u => (u.email===f.email||u.username===f.email) && u.password===f.password);
      if (found) {
        // Load full user data from storage
        const loaded = await loadUser(found.id);
        if (loaded) { setBusy(false); onLogin(loaded); return; }
      }
      // Fall back to demo users in DB
      const user = DB.users.find(u=>(u.email===f.email||u.username===f.email)&&u.password===f.password);
      if (!user) { setErr("Incorrect email/username or password."); setBusy(false); return; }
      onLogin(user);
    } catch(e) {
      const user = DB.users.find(u=>(u.email===f.email||u.username===f.email)&&u.password===f.password);
      if (!user) { setErr("Incorrect email/username or password."); setBusy(false); return; }
      onLogin(user);
    }
    setBusy(false);
  }
  async function signup(){
    if(!f.username.trim()||!f.email.trim()||!f.password){setErr("Please fill in all required fields.");return;}
    if(f.password!==f.confirm){setErr("Passwords do not match.");return;}
    if(f.password.length<6){setErr("Password must be at least 6 characters.");return;}
    if(DB.users.find(u=>u.email===f.email)){setErr("Email already registered.");return;}
    if(DB.users.find(u=>u.username.toLowerCase()===f.username.toLowerCase())){setErr("Username already taken.");return;}
    const user={
      id:"u"+Date.now(),username:f.username.trim(),email:f.email.trim(),password:f.password,
      location:f.location||PROVINCE_LOCATIONS[f.province]?.[0]||"Unknown Waters",
      province:f.province,bio:f.bio||"",joined:new Date().toISOString().slice(0,10),
      coins:0,profilePic:null,loginStreak:0,lastLogin:null,achievements:[],
      owned:["hat_none","top_tshirt","bot_jeans","boots_sneaker","rod_bamboo"],
      avatar:{skin:"#F5CBA7",hair:"#1a1a1a",hat:"hat_none",top:"top_tshirt",bot:"bot_jeans",boots:"boots_sneaker",rod:"rod_bamboo"},
    };
    DB.users.push(user);DB.catches[user.id]=[];DB.trips[user.id]=[];DB.notifications[user.id]=[];
    setBusy(true);
    try {
      await saveUser(user);
      await saveUserIndex(DB.users);
    } catch(e) { console.warn("Signup save failed:", e); }
    setBusy(false);
    onLogin(user);
  }

  return(
    <div style={{background:T.bg,minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,fontFamily:"'Segoe UI',system-ui,sans-serif"}}>
      <div style={{textAlign:"center",marginBottom:32}}>
        <div style={{fontSize:48,marginBottom:8}}>🎣</div>
        <div style={{color:T.accent,fontWeight:900,fontSize:28,letterSpacing:".04em",textShadow:`0 0 30px rgba(${rgb(T.accent)},.5)`}}>ReelNorth Angler</div>
        <div style={{color:T.dim,fontSize:11,marginTop:4,letterSpacing:".12em",textTransform:"uppercase"}}>Canada's Premier Fishing Journal</div>
      </div>
      <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:18,padding:"26px 30px",width:"100%",maxWidth:440,boxShadow:"0 24px 60px #0009"}}>
        <div style={{display:"flex",background:T.bg,borderRadius:10,padding:4,marginBottom:22}}>
          {[["login","Sign In"],["signup","Create Account"]].map(([m,l])=>(
            <button key={m} onClick={()=>{setMode(m);setErr("");}} style={{flex:1,background:mode===m?`linear-gradient(135deg,${T.accent},#0099cc)`:"transparent",color:mode===m?"#000":T.muted,border:"none",borderRadius:7,padding:"8px 0",fontWeight:700,fontSize:13,cursor:"pointer",transition:"all .15s"}}>{l}</button>
          ))}
        </div>
        {mode==="login"?(
          <>
            <TI label="Email or Username" type="text" placeholder="your@email.com" value={f.email} onChange={e=>up("email",e.target.value)}/>
            <PwI label="Password" placeholder="••••••••" value={f.password} onChange={e=>up("password",e.target.value)}/>
            <ErrBox msg={err}/>
            <PBtn onClick={login} style={{width:"100%"}}>Sign In →</PBtn>
            <div style={{textAlign:"center",marginTop:12,color:T.dim,fontSize:11}}>
              Demo: <span style={{color:T.accent,cursor:"pointer"}} onClick={()=>setF(p=>({...p,email:"jake@example.com",password:"demo123"}))}>jake@example.com / demo123</span>
            </div>
          </>
        ):(
          <>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 12px"}}>
              <TI label="Username *" type="text" placeholder="AnglerPro99" value={f.username} onChange={e=>up("username",e.target.value)}/>
              <TI label="Email *" type="email" placeholder="you@email.com" value={f.email} onChange={e=>up("email",e.target.value)}/>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 12px"}}>
              <PwI label="Password *" placeholder="Min 6 chars" value={f.password} onChange={e=>up("password",e.target.value)}/>
              <PwI label="Confirm *" placeholder="Repeat" value={f.confirm} onChange={e=>up("confirm",e.target.value)}/>
            </div>
            <Field label="Home Province *">
              <select value={f.province} onChange={e=>up("province",e.target.value)} style={selSx}>
                {PROVINCES.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
            </Field>
            <TI label="City / Town (optional)" type="text" placeholder="Winnipeg" value={f.location} onChange={e=>up("location",e.target.value)}/>
            <Field label="Bio (optional)"><textarea value={f.bio} onChange={e=>up("bio",e.target.value)} placeholder="Tell other anglers about yourself..." style={{...ISX,minHeight:50,resize:"vertical"}}/></Field>
            <ErrBox msg={err}/>
            <PBtn onClick={signup} disabled={busy} style={{width:"100%"}}>{busy?"Creating account…":"Create Account →"}</PBtn>
            <div style={{color:T.muted,fontSize:11,marginTop:8,textAlign:"center"}}>New accounts earn 🪙 5 coins on first login!</div>
          </>
        )}
      </div>
      <div style={{color:T.dim,fontSize:11,marginTop:16}}>Data stored in this browser session only.</div>
    </div>
  );
}

function AvatarBuilder({user,onSave,onClose}){
  const[av,setAv]=useState({...user.avatar});
  const setA=(k,v)=>setAv(p=>({...p,[k]:v}));
  const owned=user.owned||[];

  const cats=[
    {key:"hat",label:"🎩 Hats"},
    {key:"top",label:"👕 Tops"},
    {key:"bot",label:"👖 Bottoms"},
    {key:"boots",label:"👢 Boots"},
    {key:"rod",label:"🎣 Rods"},
  ];

  return(
    <Card style={{position:"fixed",inset:0,zIndex:500,overflowY:"auto",borderRadius:0,padding:0}}>
      <div style={{maxWidth:900,margin:"0 auto",padding:24}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <div style={{color:T.accent,fontSize:18,fontWeight:700}}>🎨 Avatar Builder</div>
          <GBtn onClick={onClose}>✕ Close</GBtn>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"200px 1fr",gap:20}}>
          {/* Preview */}
          <div>
            <div style={{background:"linear-gradient(180deg,#0a1520 0%,#0a2010 100%)",borderRadius:16,padding:20,border:`1px solid ${T.border}`,textAlign:"center",marginBottom:12}}>
              <AvatarSVG av={av} size={160}/>
            </div>
            <div style={{color:T.muted,fontSize:10,marginBottom:8,textTransform:"uppercase",letterSpacing:".08em"}}>Skin Tone</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12}}>
              {SKIN_TONES.map(t=><div key={t} onClick={()=>setA("skin",t)} style={{width:26,height:26,borderRadius:"50%",background:t,border:`2px solid ${av.skin===t?T.accent:T.border}`,cursor:"pointer",boxShadow:av.skin===t?glowBox(T.accent):"none"}}/>)}
            </div>
            <div style={{color:T.muted,fontSize:10,marginBottom:8,textTransform:"uppercase",letterSpacing:".08em"}}>Hair Colour</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}>
              {HAIR_COLORS.map(h=><div key={h} onClick={()=>setA("hair",h)} style={{width:26,height:26,borderRadius:"50%",background:h,border:`2px solid ${av.hair===h?T.accent:T.border}`,cursor:"pointer",boxShadow:av.hair===h?glowBox(T.accent):"none"}}/>)}
            </div>
            <PBtn onClick={()=>onSave(av)} style={{width:"100%"}}>Save Avatar</PBtn>
          </div>
          {/* Items */}
          <div>
            {cats.map(cat=>{
              const items=SHOP_ITEMS.filter(i=>i.cat===cat.key);
              return(
                <div key={cat.key} style={{marginBottom:18}}>
                  <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:8}}>{cat.label}</div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
                    {items.map(item=>{
                      const isOwned=owned.includes(item.id);
                      const isEquipped=av[cat.key]===item.id;
                      return(
                        <div key={item.id} onClick={()=>isOwned&&setA(cat.key,item.id)} style={{background:isEquipped?`rgba(${rgb(T.accent)},.1)`:T.bg,border:`1px solid ${isEquipped?T.accent:isOwned?T.border:T.dim}`,borderRadius:10,padding:"10px 8px",cursor:isOwned?"pointer":"not-allowed",opacity:isOwned?1:.4,textAlign:"center",transition:"all .15s"}}>
                          <div style={{fontSize:20,marginBottom:4}}>{item.icon||"📦"}</div>
                          <div style={{width:20,height:6,borderRadius:3,background:item.color,margin:"0 auto 4px"}}/>
                          <div style={{color:isEquipped?T.accent:isOwned?T.text:T.dim,fontSize:10,fontWeight:600}}>{item.name}</div>
                          {isEquipped&&<div style={{color:T.accent,fontSize:9,marginTop:2}}>✓ ON</div>}
                          {!isOwned&&<div style={{color:T.dim,fontSize:10}}>🔒 Buy in Shop</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}

function ShopPage({user,setUser}){
  const[tab,setTab]=useState("hat");
  const[confirm,setConfirm]=useState(null);
  const[toast,setToast]=useState("");
  const showToast=msg=>{setToast(msg);setTimeout(()=>setToast(""),3000);};

  function buy(item){
    // Home province banner — grant for free if not already owned
    if(item._provCode&&item._provCode===user.province){
      if(!(user.owned||[]).includes(item.id)){
        const idx=DB.users.findIndex(u=>u.id===user.id);
        DB.users[idx].owned=[...(DB.users[idx].owned||[]),item.id];
        setUser({...DB.users[idx]});
        scheduleSave(DB.users[idx]);
        showToast("🏠 "+item.name+" banner is FREE for your home province!");
      } else {
        showToast("Already owned — check your banner collection!");
      }
      return;
    }
    if((user.owned||[]).includes(item.id)){showToast("Already owned!");return;}
    if(user.coins<item.price){showToast("Not enough coins! Keep fishing 🎣");return;}
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx].coins-=item.price;
    DB.users[idx].owned=[...(DB.users[idx].owned||[]),item.id];
    setUser({...DB.users[idx]});
    scheduleSave(DB.users[idx]);
    showToast(`✓ Purchased "${item.name}"!`);
    setConfirm(null);
  }

  const cats=[{k:"hat",l:"🎩 Hats"},{k:"top",l:"👕 Tops"},{k:"bot",l:"👖 Bottoms"},{k:"boots",l:"👢 Boots"},{k:"rod",l:"🎣 Rods"}];
  const items=SHOP_ITEMS.filter(i=>i.cat===tab);

  return(
    <div>
      {toast&&<div style={{position:"fixed",top:70,right:24,background:"#0D2A0D",border:glowBorder(T.accentD,.4),borderRadius:10,padding:"10px 18px",color:T.accentD,fontWeight:600,fontSize:13,zIndex:300}}>{toast}</div>}
      {confirm&&(
        <div onClick={()=>setConfirm(null)} style={{position:"fixed",inset:0,background:"#000c",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(T.accent,.5),borderRadius:18,padding:28,maxWidth:340,width:"100%",textAlign:"center"}}>
            <div style={{fontSize:36,marginBottom:8}}>{confirm.icon||"🛒"}</div>
            <div style={{color:T.text,fontSize:18,fontWeight:700,marginBottom:4}}>Buy {confirm.name}?</div>
            <div style={{color:T.muted,fontSize:13,marginBottom:16}}>{confirm.desc}</div>
            <div style={{color:T.accentC,fontSize:24,fontWeight:700,marginBottom:20}}>🪙 {confirm.price}</div>
            <div style={{display:"flex",gap:10}}>
              <PBtn onClick={()=>buy(confirm)} style={{flex:1}}>Confirm</PBtn>
              <GBtn onClick={()=>setConfirm(null)} style={{flex:1}}>Cancel</GBtn>
            </div>
          </div>
        </div>
      )}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
        <div style={{color:T.text,fontSize:18,fontWeight:700}}>🛒 Tackle Shop</div>
        <Coin n={user.coins}/>
      </div>
      <div style={{color:T.muted,fontSize:12,marginBottom:16}}>Spend coins on gear and clothing for your avatar. Earn coins by logging catches and completing achievements.</div>
      <div style={{display:"flex",gap:8,marginBottom:20}}>
        {cats.map(c=><button key={c.k} onClick={()=>setTab(c.k)} style={{background:tab===c.k?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:tab===c.k?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"8px 16px",fontSize:13,cursor:"pointer",fontWeight:tab===c.k?700:400}}>{c.l}</button>)}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14}}>
        {items.map(item=>{
          const owned=(user.owned||[]).includes(item.id);
          const canAfford=user.coins>=item.price;
          return(
            <div key={item.id} style={{background:T.card,border:`1px solid ${owned?"rgba(6,255,165,.3)":canAfford?T.border:"rgba(255,107,107,.2)"}`,borderRadius:14,padding:"16px 14px",textAlign:"center",position:"relative"}}>
              {owned&&<div style={{position:"absolute",top:8,right:8,background:"rgba(6,255,165,.12)",color:T.accentD,fontSize:9,fontWeight:700,padding:"2px 7px",borderRadius:8}}>OWNED</div>}
              <div style={{fontSize:28,marginBottom:6}}>{item.icon||"📦"}</div>
              <div style={{width:36,height:10,borderRadius:5,background:item.color,margin:"0 auto 8px"}}/>
              <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:3}}>{item.name}</div>
              <div style={{color:T.muted,fontSize:11,marginBottom:12}}>{item.desc}</div>
              {item.price===0||item.default?(
                <div style={{color:T.muted,fontSize:11}}>Free starter item</div>
              ):owned?(
                <div style={{color:T.accentD,fontSize:12,fontWeight:600}}>✓ In collection</div>
              ):(
                <button onClick={()=>setConfirm(item)} disabled={!canAfford} style={{background:canAfford?`linear-gradient(135deg,${T.accent},#0099cc)`:"#1a2030",color:canAfford?"#000":T.dim,border:"none",borderRadius:8,padding:"8px 14px",fontWeight:700,fontSize:12,cursor:canAfford?"pointer":"not-allowed",width:"100%"}}>
                  {canAfford?`🪙 ${item.price}`:`Need ${item.price-user.coins} more`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Province Banner Store section ── */}
      <div style={{marginTop:28}}>
        <div style={{color:T.text,fontWeight:700,fontSize:15,marginBottom:4}}>🍁 Province Banners</div>
        <div style={{color:T.muted,fontSize:12,marginBottom:14}}>Your home province is always free. Buy other provinces for 🪙150 coins each — they appear in your banner collection.</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
          {Object.entries(PROVINCE_BANNER_META).map(([code,meta])=>{
            const isHome=code===user.province;
            const itemId="prov_banner_"+code;
            const alreadyOwned=(user.owned||[]).includes(itemId)||isHome;
            const canAfford=user.coins>=meta.price;
            const provItem={id:itemId,name:meta.name,price:meta.price,_provCode:code,icon:"🍁"};
            return(
              <div key={code} style={{background:T.card,border:`1px solid ${isHome?"rgba(6,255,165,.35)":alreadyOwned?"rgba(6,255,165,.2)":canAfford?T.border:"rgba(255,107,107,.2)"}`,borderRadius:14,overflow:"hidden",position:"relative",textAlign:"center"}}>
                {/* Badge */}
                {isHome&&<div style={{position:"absolute",top:6,right:6,background:"rgba(6,255,165,.9)",color:"#000",fontSize:8,fontWeight:800,padding:"2px 6px",borderRadius:5,zIndex:2}}>FREE 🏠</div>}
                {!isHome&&alreadyOwned&&<div style={{position:"absolute",top:6,right:6,background:"rgba(6,255,165,.12)",color:T.accentD,fontSize:8,fontWeight:700,padding:"2px 6px",borderRadius:5,zIndex:2}}>OWNED ✓</div>}
                {/* Banner preview */}
                <div style={{height:72,position:"relative"}}>
                  <ProvinceBannerImg code={code} height={72}/>
                </div>
                {/* Info */}
                <div style={{padding:"10px 10px 12px"}}>
                  <div style={{color:isHome?T.accentD:T.text,fontWeight:700,fontSize:12,marginBottom:6}}>{meta.name}</div>
                  {isHome?(
                    <div style={{color:T.accentD,fontSize:11,fontWeight:600}}>✓ Unlocked free</div>
                  ):alreadyOwned?(
                    <div style={{color:T.accentD,fontSize:11,fontWeight:600}}>✓ In collection</div>
                  ):(
                    <button onClick={()=>setConfirm(provItem)} disabled={!canAfford}
                      style={{background:canAfford?`linear-gradient(135deg,${T.accent},#0099cc)`:"#1a2030",color:canAfford?"#000":T.dim,border:"none",borderRadius:8,padding:"7px 10px",fontWeight:700,fontSize:11,cursor:canAfford?"pointer":"not-allowed",width:"100%"}}>
                      {canAfford?`🪙 ${meta.price}`:`Need ${meta.price-user.coins} more`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function getMoonPhase(dateStr){
  const date = new Date(dateStr||Date.now());
  const synodic = 29.53058867;
  const known = new Date("2000-01-06"); // known new moon
  const diff = (date - known) / (1000*60*60*24);
  const phase = ((diff % synodic) + synodic) % synodic;
  if(phase < 1.85)   return "🌑 New Moon";
  if(phase < 7.38)   return "🌒 Waxing Crescent";
  if(phase < 9.22)   return "🌓 First Quarter";
  if(phase < 14.77)  return "🌔 Waxing Gibbous";
  if(phase < 16.61)  return "🌕 Full Moon";
  if(phase < 22.15)  return "🌖 Waning Gibbous";
  if(phase < 23.99)  return "🌗 Last Quarter";
  if(phase < 29.53)  return "🌘 Waning Crescent";
  return "🌑 New Moon";
}
const MOON_PHASES = ["🌑 New Moon","🌒 Waxing Crescent","🌓 First Quarter","🌔 Waxing Gibbous","🌕 Full Moon","🌖 Waning Gibbous","🌗 Last Quarter","🌘 Waning Crescent"];

function AdvancedConditions({form, sf, date}){
  const[open,setOpen]=useState(false);

  const moon=getMoonPhase(date||form.date);
  return(
    <div style={{marginBottom:12}}>
      <button type="button" onClick={()=>setOpen(o=>!o)} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"6px 14px",fontSize:11,cursor:"pointer",width:"100%",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span>🌡️ Advanced Conditions (depth, temp, pressure, moon)</span>
        <span style={{color:T.accent}}>{open?"▲ collapse":"▼ expand"}</span>
      </button>
      {open&&(
        <div style={{background:T.bg,border:`1px solid ${T.border}`,borderRadius:"0 0 8px 8px",padding:"12px 14px",marginTop:-1}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:"0 12px"}}>
            <Field label="Depth (ft)">
              <input type="number" step="1" value={form.depth||""} onChange={e=>sf("depth",e.target.value)} style={ISX} placeholder="e.g. 12"/>
            </Field>
            <Field label="Air Temp (°C)">
              <input type="number" step="0.5" value={form.airTemp||""} onChange={e=>sf("airTemp",e.target.value)} style={ISX} placeholder="auto-filled"/>
            </Field>
            <Field label="Water Temp (°C)">
              <input type="number" step="0.5" value={form.waterTemp||""} onChange={e=>sf("waterTemp",e.target.value)} style={ISX} placeholder="e.g. 18"/>
            </Field>
            <Field label="Wind (km/h)">
              <input type="number" step="1" value={form.windSpeed||""} onChange={e=>sf("windSpeed",e.target.value)} style={ISX} placeholder="auto-filled"/>
            </Field>
            <Field label="Pressure (hPa)">
              <input type="number" step="1" value={form.pressure||""} onChange={e=>sf("pressure",e.target.value)} style={ISX} placeholder="auto-filled"/>
            </Field>
            <Field label="Cloud Cover (%)">
              <input type="number" step="5" min="0" max="100" value={form.cloudCover||""} onChange={e=>sf("cloudCover",e.target.value)} style={ISX} placeholder="auto-filled"/>
            </Field>
            <Field label="Moon Phase">
              <select value={form.moonPhase||moon} onChange={e=>sf("moonPhase",e.target.value)} style={selSx}>
                {MOON_PHASES.map(m=><option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
          </div>
          <div style={{color:T.muted,fontSize:10,marginTop:4}}>
            🌙 Auto moon phase for {date}: <span style={{color:T.accent,fontWeight:600}}>{moon}</span> · Air temp, wind, pressure and cloud cover auto-filled from weather API when available
          </div>
        </div>
      )}
    </div>
  );
}

function CatchModal({fish,onClose}){
  if(!fish)return null;
  const sp=SPECIES[fish.species]||{};
  return(
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"#000c",zIndex:400,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(sp.color||T.accent),borderRadius:18,padding:26,maxWidth:520,width:"100%",maxHeight:"90vh",overflowY:"auto"}}>
        <div style={{display:"flex",gap:14,marginBottom:18}}>
          <FishSVG species={fish.species} size={80}/>
          <div>
            <div style={{color:sp.color||T.accent,fontSize:20,fontWeight:700,marginBottom:2}}>{fish.species}</div>
            <div style={{color:T.muted,fontSize:12}}>{fish.date}{fish.time?" · "+fish.time:""} · {fish.location}</div>
            <div style={{color:T.muted,fontSize:12}}>{fish.province?PROVINCES.find(p=>p.code===fish.province)?.name:""}</div>
            <div style={{display:"flex",gap:6,marginTop:6,flexWrap:"wrap"}}>
              {isTrophy(fish)&&<Pill color={T.accentC}>🏆 Trophy</Pill>}
              {sp.rare&&<Pill color={T.accentE}>⭐ Rare Species</Pill>}
            </div>
          </div>
        </div>
        {fish.photo&&<img src={fish.photo} alt="catch" style={{width:"100%",maxHeight:220,objectFit:"cover",borderRadius:10,marginBottom:14,border:`1px solid ${T.border}`}}/>}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
          {[["⚖️ Weight",`${fish.weight} lbs`],["📏 Length",`${fish.length}"`],["🎣 Bait",fish.bait||"—"],["⚙️ Gear",fish.gear||"Not specified"],["🌤️ Weather",fish.weather||"—"],["💧 Water",fish.water||"—"]].map(([k,v])=>(
            <div key={k} style={{background:T.bg,borderRadius:8,padding:"9px 11px"}}><div style={{color:T.muted,fontSize:10,marginBottom:2}}>{k}</div><div style={{color:T.text,fontSize:12}}>{v}</div></div>
          ))}
        </div>
        {fish.notes&&<div style={{background:T.bg,borderRadius:8,padding:"10px 12px",marginBottom:12}}><div style={{color:T.muted,fontSize:10,marginBottom:3}}>📝 Notes</div><div style={{color:T.muted,fontSize:12,fontStyle:"italic"}}>{fish.notes}</div></div>}
        <button onClick={onClose} style={{width:"100%",padding:10,background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,cursor:"pointer",fontSize:13}}>Close</button>
      </div>
    </div>
  );
}

function FishCard({fish,onClick,onDelete}){
  const sp=SPECIES[fish.species]||{};
  const trophy=isTrophy(fish);
  return(
    <div className="card-hover" style={{background:T.card,border:`1px solid ${trophy?sp.color||T.accentC:T.border}`,borderRadius:14,padding:"12px 14px",cursor:"pointer",position:"relative",overflow:"hidden",transition:"border-color .2s,transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s ease",boxShadow:trophy?glowBox(sp.color||T.accentC,.2):"none"}}>
      {trophy&&<div style={{position:"absolute",top:0,right:0,background:sp.color||T.accentC,color:"#000",fontSize:9,fontWeight:700,padding:"2px 8px",borderBottomLeftRadius:8}}>TROPHY</div>}
      {sp.rare&&<div style={{position:"absolute",top:0,left:0,background:T.accentE,color:"#000",fontSize:9,fontWeight:700,padding:"2px 8px",borderBottomRightRadius:8}}>RARE</div>}
      <div onClick={()=>onClick(fish)} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
        {fish.photo?(
          <img src={fish.photo} alt="catch" style={{width:52,height:40,objectFit:"cover",borderRadius:8,border:`1px solid ${T.border}`,flexShrink:0}}/>
        ):(
          <FishSVG species={fish.species} size={52}/>
        )}
        <div>
          <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:15}}>{fish.species}</div>
          <div style={{color:T.dim,fontSize:10}}>{fish.date}{fish.time?" · "+fish.time:""}</div>
        </div>
      </div>
      <div onClick={()=>onClick(fish)} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"3px 10px",marginBottom:8}}>
        {[["Weight",`${fish.weight} lbs`],["Length",`${fish.length}"`],["Location",fish.location],["Bait",fish.bait||"—"]].map(([k,v])=>(
          <div key={k}><div style={{color:T.muted,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".04em"}}>{k}</div><div style={{color:T.muted,fontSize:12,marginTop:1}}>{v}</div></div>
        ))}
      </div>
      <button onClick={e=>{e.stopPropagation();onDelete(fish);}} style={{width:"100%",background:"rgba(255,107,107,.08)",border:"1px solid rgba(255,107,107,.25)",color:T.danger,borderRadius:7,padding:"4px 0",fontSize:10,cursor:"pointer",fontWeight:600}}>🗑️ Delete Catch</button>
    </div>
  );
}


function LegalSizeTag({species, province, length}){
  const sp = SPECIES[species];
  if(!sp||!sp.legalSize) return null;
  const limit = sp.legalSize[province];
  if(!limit) return null;
  const lengthCm = length ? Math.round(length * 2.54) : null;
  const legal = lengthCm ? lengthCm >= limit : null;
  const isNone = limit === 0;
  return(
    <div style={{display:"inline-flex",alignItems:"center",gap:5,
      background:isNone?"rgba(255,107,107,.1)":legal===true?"rgba(6,255,165,.1)":legal===false?"rgba(255,107,107,.1)":"rgba(145,152,161,.08)",
      border:`1px solid ${isNone?"rgba(255,107,107,.35)":legal===true?"rgba(6,255,165,.35)":legal===false?"rgba(255,107,107,.35)":"rgba(145,152,161,.2)"}`,
      borderRadius:6, padding:"3px 9px", fontSize:11, fontWeight:600}}>
      <span>{isNone?"🔒 C&R Only":legal===true?"✅ Legal":legal===false?"⛔ Under Size":"📏 Min "+limit+"cm"}</span>
      {!isNone&&<span style={{color:"#9198a1",fontSize:10,fontWeight:400}}>
        ({limit}cm min{lengthCm?` · yours: ${lengthCm}cm`:""})
      </span>}
    </div>
  );
}

function RegCard({species, province}){
  const sp = SPECIES[species];
  if(!sp) return null;
  const limit = sp.legalSize?.[province];
  const isNone = limit === 0;
  const provName = PROVINCES.find(p=>p.code===province)?.name||province;
  return(
    <div style={{background:isNone?`rgba(255,107,107,.06)`:`rgba(6,255,165,.04)`,
      border:`1px solid ${isNone?"rgba(255,107,107,.25)":"rgba(6,255,165,.2)"}`,
      borderRadius:10, padding:"10px 14px", marginBottom:8}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:6}}>
        <div>
          <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:13}}>{species}</div>
          <div style={{color:T.muted,fontSize:11,marginTop:2}}>{provName} regulations</div>
        </div>
        <div style={{textAlign:"right"}}>
          {isNone
            ?<div style={{color:T.danger,fontWeight:700,fontSize:13}}>🔒 Catch & Release Only</div>
            :limit
              ?<div><div style={{color:T.accentD,fontWeight:700,fontSize:15}}>{limit} cm</div>
                <div style={{color:T.muted,fontSize:10}}>minimum keep size · {Math.round(limit/2.54)}"</div></div>
              :<div style={{color:T.dim,fontSize:12}}>No size limit listed</div>
          }
        </div>
      </div>
    </div>
  );
}

function CatchLog({catches,setCatches,userId,user,setUser,onAchievement,onXP,onCatchSaved}){
  const[selected,setSelected]=useState(null);
  const[sort,setSort]=useState("date");
  const[filterSp,setFilterSp]=useState("All");
  const[showForm,setShowForm]=useState(false);
  const[photoPreview,setPhotoPreview]=useState(null);
  const[deleteConfirm,setDeleteConfirm]=useState(null);
  const[province,setProvince]=useState(user.province||"MB");
  const[customLoc,setCustomLoc]=useState("");
  const[useCustom,setUseCustom]=useState(false);
  const fileRef=useRef();
  const[form,setForm]=useState({
    species:Object.keys(SPECIES)[0],weight:"",length:"",
    location:PROVINCE_LOCATIONS[user.province||"MB"]?.[0]||"",
    bait:ALL_BAITS[0],weather:WEATHER[0],water:WATER[0],
    date:new Date().toISOString().slice(0,10),time:"",notes:"",gear:"",
    depth:"",airTemp:"",waterTemp:"",windSpeed:"",pressure:"",moonPhase:"",cloudCover:"",
  });
  const sf=(k,v)=>setForm(p=>({...p,[k]:v}));
  const[weatherLoading,setWeatherLoading]=useState(false);
  const[weatherFetched,setWeatherFetched]=useState(false);

  useEffect(()=>{
    if(!showForm) return;
    setWeatherFetched(false);
    setWeatherLoading(true);
    fetchWeatherForProvince(province).then(w=>{
      if(w) sf("weather",w);
      setWeatherLoading(false);
      setWeatherFetched(true);
    }).catch(()=>setWeatherLoading(false));
  },[showForm, province]);

  const locOptions=PROVINCE_LOCATIONS[province]||[];
  const allSp=["All",...Object.keys(SPECIES)];
  let filtered=filterSp==="All"?catches:catches.filter(c=>c.species===filterSp);
  filtered=[...filtered].sort((a,b)=>sort==="date"?b.date.localeCompare(a.date):sort==="weight"?b.weight-a.weight:b.length-a.length);

  function handlePhoto(e){
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>setPhotoPreview(ev.target.result);
    reader.readAsDataURL(file);
  }

  function addCatch(){
    if(!form.weight||!form.length)return;
    const loc=useCustom?customLoc:form.location;
    if(!loc)return;
    const nc={...form,id:userId+"_"+Date.now(),uid:userId,province,location:loc,
      weight:parseFloat(form.weight),length:parseFloat(form.length),photo:photoPreview||null};
    DB.catches[userId]=[...(DB.catches[userId]||[]),nc];
    const newCatches=[...DB.catches[userId]];
    setCatches(newCatches);

    const idx=DB.users.findIndex(u=>u.id===userId);
    let earned=5;
    if(isTrophy(nc))earned+=20;
    if(SPECIES[nc.species]?.rare)earned+=15;
    if(nc.photo)earned+=5;
    if(nc.notes&&nc.notes.length>20)earned+=3;
    DB.users[idx].coins=(DB.users[idx].coins||0)+earned;

    const newAchs=[];
    ACHIEVEMENTS.forEach(ach=>{
      if((DB.users[idx].achievements||[]).includes(ach.id))return;
      if(ach.check(newCatches,DB.users[idx])){
        DB.users[idx].achievements=[...(DB.users[idx].achievements||[]),ach.id];
        DB.users[idx].coins+=ach.coins;
        newAchs.push(ach);
      }
    });
    setUser({...DB.users[idx]});
    newAchs.forEach(a=>onAchievement(a));
    if(onXP) onXP(earned, T.accentC);
    if(onCatchSaved) onCatchSaved(nc, DB.users.find(u=>u.id===userId));

    // Trophy notification — add to user's notifications
    if(isTrophy(nc)){
      const notifUser = DB.users.find(u=>u.id===userId);
      if(notifUser){
        if(!DB.notifications[userId]) DB.notifications[userId]=[];
        DB.notifications[userId]=[{
          id:"trophy_"+Date.now(),type:"trophy",
          text:`🏆 Trophy ${nc.species} — ${nc.weight} lbs!`,
          date:new Date().toISOString().slice(0,10),read:false
        },...DB.notifications[userId]];
      }
    }

    setShowForm(false);setPhotoPreview(null);
    setForm({species:Object.keys(SPECIES)[0],weight:"",length:"",
      location:locOptions[0]||"",bait:ALL_BAITS[0],weather:WEATHER[0],water:WATER[0],
      date:new Date().toISOString().slice(0,10),time:"",notes:"",gear:"",
      depth:"",airTemp:"",waterTemp:"",windSpeed:"",pressure:"",moonPhase:"",cloudCover:""});
    setCustomLoc("");setUseCustom(false);
  }

  function doDelete(fish){
    const updated=(DB.catches[userId]||[]).filter(c=>c.id!==fish.id);
    DB.catches[userId]=updated;
    setCatches([...updated]);

    const idx=DB.users.findIndex(u=>u.id===userId);
    let lost=5;
    if(isTrophy(fish))lost+=20;
    if(SPECIES[fish.species]?.rare)lost+=15;
    if(fish.photo)lost+=5;
    if(fish.notes&&fish.notes.length>20)lost+=3;
    DB.users[idx].coins=Math.max(0,(DB.users[idx].coins||0)-lost);

    const prevAchs=DB.users[idx].achievements||[];
    const validAchs=ACHIEVEMENTS.filter(a=>a.check(updated,DB.users[idx])).map(a=>a.id);
    DB.users[idx].achievements=prevAchs.filter(id=>validAchs.includes(id));
    setUser({...DB.users[idx]});
    setDeleteConfirm(null);
  }

  return(
    <div>
      <CatchModal fish={selected} onClose={()=>setSelected(null)}/>
      {deleteConfirm&&(
        <div onClick={()=>setDeleteConfirm(null)} style={{position:"fixed",inset:0,background:"#000c",zIndex:400,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(T.danger,.5),borderRadius:18,padding:28,maxWidth:360,width:"100%",textAlign:"center"}}>
            <div style={{fontSize:36,marginBottom:12}}>🗑️</div>
            <div style={{color:T.text,fontSize:17,fontWeight:700,marginBottom:6}}>Delete this catch?</div>
            <div style={{color:T.muted,fontSize:13,marginBottom:6}}>{deleteConfirm.species} · {deleteConfirm.weight} lbs · {deleteConfirm.date}</div>
            <div style={{color:T.danger,fontSize:12,marginBottom:20}}>This will remove the catch, reset any achievements tied to it, and deduct the coins you earned from it.</div>
            <div style={{display:"flex",gap:10}}>
              <PBtn onClick={()=>doDelete(deleteConfirm)} color={T.danger} style={{flex:1}}>Yes, Delete</PBtn>
              <GBtn onClick={()=>setDeleteConfirm(null)} style={{flex:1}}>Cancel</GBtn>
            </div>
          </div>
        </div>
      )}

      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{color:T.text,fontSize:18,fontWeight:700}}>🎣 Catch Log</div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <span style={{color:T.muted,fontSize:11}}>🪙 +5 per catch</span>
          <PBtn onClick={()=>setShowForm(!showForm)}>+ Log Catch</PBtn>
        </div>
      </div>

      {showForm&&(
        <Card style={{marginBottom:18,border:glowBorder(T.accent,.3)}}>
          <div style={{color:T.accent,fontWeight:700,marginBottom:14,fontSize:15}}>🎣 Log New Catch</div>
          {/* Province & Location */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 12px",marginBottom:0}}>
            <Field label="Province *">
              <select value={province} onChange={e=>{setProvince(e.target.value);sf("location",PROVINCE_LOCATIONS[e.target.value]?.[0]||"");setUseCustom(false);}} style={selSx}>
                {PROVINCES.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Location *">
              {useCustom?(
                <div style={{display:"flex",gap:6}}>
                  <input value={customLoc} onChange={e=>setCustomLoc(e.target.value)} placeholder="Type location name…" style={{...ISX,flex:1}}/>
                  <button onClick={()=>setUseCustom(false)} style={{background:T.bg,border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"0 10px",cursor:"pointer",fontSize:11}}>List</button>
                </div>
              ):(
                <div style={{display:"flex",gap:6}}>
                  <select value={form.location} onChange={e=>sf("location",e.target.value)} style={{...selSx,flex:1}}>
                    {locOptions.map(l=><option key={l} value={l}>{l}</option>)}
                  </select>
                  <button onClick={()=>setUseCustom(true)} style={{background:T.bg,border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"0 10px",cursor:"pointer",fontSize:11}}>Custom</button>
                </div>
              )}
            </Field>
          </div>
          {/* Main fields */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"0 12px"}}>
            <Field label="Species *">
              <select value={form.species} onChange={e=>sf("species",e.target.value)} style={selSx}>
                {Object.keys(SPECIES).map(s=><option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Weight (lbs) *"><input type="number" step=".1" value={form.weight} onChange={e=>sf("weight",e.target.value)} style={ISX} placeholder="e.g. 4.5"/></Field>
            <Field label='Length (inches) *'><input type="number" step=".5" value={form.length} onChange={e=>sf("length",e.target.value)} style={ISX} placeholder="e.g. 22"/></Field>
            <Field label="Bait / Lure">
              <select value={form.bait} onChange={e=>sf("bait",e.target.value)} style={selSx}>
                {ALL_BAITS.map(b=><option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
            <Field label="Date"><input type="date" value={form.date} onChange={e=>sf("date",e.target.value)} style={ISX}/></Field>
            <Field label="Time (optional)"><input type="time" value={form.time} onChange={e=>sf("time",e.target.value)} style={ISX}/></Field>
            <Field label={
              <div style={{display:"flex",alignItems:"center",gap:7}}>
                <span>Weather</span>
                {weatherLoading&&<span style={{fontSize:10,color:T.accent,animation:"spin 1s linear infinite",display:"inline-block"}}>⟳</span>}
                {weatherFetched&&!weatherLoading&&<span style={{fontSize:10,color:T.accentD,fontWeight:700}}>✓ Auto-detected</span>}
                <button type="button" onClick={()=>{setWeatherLoading(true);fetchWeatherForProvince(province).then(data=>{if(data){sf("weather",data.weather);if(data.airTemp!==undefined)sf("airTemp",String(data.airTemp));if(data.windSpeed!==undefined)sf("windSpeed",String(data.windSpeed));}setWeatherLoading(false);setWeatherFetched(true);});}} style={{background:"none",border:`1px solid ${T.border}`,color:T.muted,borderRadius:6,padding:"1px 7px",fontSize:10,cursor:"pointer",marginLeft:2}}>↻ Refresh</button>
              </div>
            }>
              <div style={{position:"relative"}}>
                <select value={form.weather} onChange={e=>{sf("weather",e.target.value);setWeatherFetched(false);}} style={{...selSx,paddingLeft:weatherLoading?"32px":"12px",opacity:weatherLoading?.7:1}}>
                  {WEATHER.map(w=><option key={w} value={w}>{w}</option>)}
                </select>
                {weatherLoading&&<div style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",fontSize:13,pointerEvents:"none"}}>⟳</div>}
              </div>
            </Field>
            <Field label="Water Condition">
              <select value={form.water} onChange={e=>sf("water",e.target.value)} style={selSx}>
                {WATER.map(w=><option key={w} value={w}>{w}</option>)}
              </select>
            </Field>
            <Field label="Gear (optional)"><input type="text" value={form.gear} onChange={e=>sf("gear",e.target.value)} style={ISX} placeholder="e.g. 7ft rod, 12lb braid"/></Field>
          </div>
          <AdvancedConditions form={form} sf={sf} date={form.date}/>
          <Field label="Notes (optional)">
            <textarea value={form.notes} onChange={e=>sf("notes",e.target.value)} style={{...ISX,minHeight:56,resize:"vertical"}} placeholder="How did you catch it? Any tips?"/>
          </Field>
          {/* Photo */}
          <div style={{marginBottom:16}}>
            <div style={{color:T.muted,fontSize:10,textTransform:"uppercase",letterSpacing:".08em",marginBottom:6}}>Photo (optional) +🪙5</div>
            <input type="file" accept="image/*" ref={fileRef} onChange={handlePhoto} style={{display:"none"}}/>
            <button onClick={()=>fileRef.current.click()} style={{background:T.bg,border:`1px dashed ${T.border}`,color:T.muted,borderRadius:8,padding:"8px 16px",cursor:"pointer",fontSize:12,marginRight:10}}>📷 Upload Photo</button>
            {photoPreview&&<img src={photoPreview} alt="preview" style={{width:60,height:50,objectFit:"cover",borderRadius:6,border:`1px solid ${T.accent}`,verticalAlign:"middle"}}/>}
            {photoPreview&&<button onClick={()=>setPhotoPreview(null)} style={{background:"none",border:"none",color:T.danger,cursor:"pointer",marginLeft:8,fontSize:11}}>✕ Remove</button>}
          </div>
          <div style={{display:"flex",gap:10}}>
            <PBtn onClick={addCatch}>Save Catch</PBtn>
            <GBtn onClick={()=>{setShowForm(false);setPhotoPreview(null);}}>Cancel</GBtn>
          </div>
        </Card>
      )}

      {/* Filters */}
      <div style={{display:"flex",gap:10,marginBottom:16,flexWrap:"wrap",alignItems:"center"}}>
        <select value={filterSp} onChange={e=>setFilterSp(e.target.value)} style={{...selSx,width:"auto"}}>
          {allSp.map(s=><option key={s} value={s}>{s}</option>)}
        </select>
        <div style={{display:"flex",gap:6}}>
          {[["date","📅 Date"],["weight","⚖️ Weight"],["length","📏 Length"]].map(([s,l])=>(
            <button key={s} onClick={()=>setSort(s)} style={{background:sort===s?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:sort===s?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:8,padding:"7px 14px",fontSize:12,cursor:"pointer",fontWeight:sort===s?700:400}}>{l}</button>
          ))}
        </div>
        <div style={{marginLeft:"auto",color:T.muted,fontSize:12}}>{filtered.length} catches</div>
      </div>

      {filtered.length===0?(
        <div style={{textAlign:"center",padding:"48px 0"}}>
          <div style={{fontSize:48,marginBottom:12}}>🎣</div>
          <div style={{color:T.muted,fontSize:15}}>No catches logged yet. Hit the water!</div>
        </div>
      ):(
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:12}}>
          {filtered.map((c,i)=>(
            <div key={c.id} className="anim-fade-up" style={{animationDelay:`${Math.min(i*.04,.3)}s`,opacity:0}}>
              <FishCard fish={c} onClick={setSelected} onDelete={setDeleteConfirm}/>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AnalyticsPage({catches}){
  const[tab,setTab]=useState("overview");

  if(catches.length===0)return(
    <div style={{textAlign:"center",padding:"60px 0"}}>
      <div style={{fontSize:48,marginBottom:12}}>📊</div>
      <div style={{color:T.text,fontSize:15,fontWeight:600,marginBottom:8}}>No data yet</div>
      <div style={{color:T.muted,fontSize:13}}>Log some catches to unlock your analytics dashboard!</div>
    </div>
  );

  const bySpecies={},byMonth={},byWeather={},byWater={},byLocation={},byProvince={},byBait={},byMoon={},byDepth={};
  const byHour=Array(24).fill(0);
  const catchesPerDay={};
  const weightOverTime=[];

  catches.forEach(c=>{
    bySpecies[c.species]=(bySpecies[c.species]||[]);bySpecies[c.species].push(c);
    const m=(c.date||"").slice(0,7);if(m){byMonth[m]=(byMonth[m]||[]);byMonth[m].push(c);}
    if(c.weather){byWeather[c.weather]=(byWeather[c.weather]||[]);byWeather[c.weather].push(c);}
    if(c.water){byWater[c.water]=(byWater[c.water]||[]);byWater[c.water].push(c);}
    if(c.location){byLocation[c.location]=(byLocation[c.location]||[]);byLocation[c.location].push(c);}
    if(c.province)byProvince[c.province]=(byProvince[c.province]||0)+1;
    if(c.bait){byBait[c.bait]=(byBait[c.bait]||[]);byBait[c.bait].push(c);}
    if(c.moonPhase){byMoon[c.moonPhase]=(byMoon[c.moonPhase]||[]);byMoon[c.moonPhase].push(c);}
    if(c.depth){const db=Math.floor(parseFloat(c.depth)/4)*4;const k=`${db}–${db+4}ft`;byDepth[k]=(byDepth[k]||[]);byDepth[k].push(c);}
    if(c.time){const h=parseInt(c.time.slice(0,2));if(!isNaN(h))byHour[h]++;}
    if(c.date)catchesPerDay[c.date]=(catchesPerDay[c.date]||0)+1;
    if(c.date)weightOverTime.push({date:c.date,weight:c.weight,species:c.species});
  });
  weightOverTime.sort((a,b)=>a.date.localeCompare(b.date));

  const spEntries=Object.entries(bySpecies).sort((a,b)=>b[1].length-a[1].length);
  const totalWeight=catches.reduce((a,c)=>a+c.weight,0);
  const heaviest=catches.reduce((a,c)=>c.weight>a.weight?c:a,catches[0]);
  const longest=catches.reduce((a,c)=>c.length>a.length?c:a,catches[0]);
  const bestDay=Object.entries(catchesPerDay).sort((a,b)=>b[1]-a[1])[0];
  const speciesCompletion=Math.round((Object.keys(bySpecies).length/Object.keys(SPECIES).length)*100);
  const MONTH_NAMES=["","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const monthEntries=Object.entries(byMonth).sort((a,b)=>a[0].localeCompare(b[0]));
  const bestMonth=Object.entries(byMonth).sort((a,b)=>b[1].length-a[1].length)[0];
  const topWeather=Object.entries(byWeather).sort((a,b)=>b[1].length-a[1].length)[0];
  const topLocation=Object.entries(byLocation).sort((a,b)=>b[1].length-a[1].length)[0];
  const avgHours=catches.filter(c=>c.time).map(c=>parseInt(c.time.slice(0,2))).filter(h=>!isNaN(h));
  const peakHour=avgHours.length?Math.round(avgHours.reduce((a,b)=>a+b,0)/avgHours.length):null;
  const maxHour=Math.max(...byHour,1);

  const baitSuccess=Object.entries(byBait).map(([b,arr])=>({
    bait:b,count:arr.length,
    avgWeight:(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1),
    pct:Math.round((arr.length/catches.length)*100),
    maxWeight:Math.max(...arr.map(c=>c.weight)),
  })).sort((a,b)=>b.count-a.count);

  function generateInsights(){
    const insights=[];

    Object.entries(byWeather).forEach(([w,arr])=>{
      if(arr.length<2)return;
      const avgW=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
      const overallAvg=(totalWeight/catches.length).toFixed(1);
      if(parseFloat(avgW)>parseFloat(overallAvg)*1.2&&arr.length>=2){
        insights.push({icon:"🌤️",type:"weather",confidence:"high",
          text:`You catch ${((parseFloat(avgW)/parseFloat(overallAvg)-1)*100).toFixed(0)}% heavier fish during ${w.replace(/^[^\s]+ /,"")} conditions (avg ${avgW} lbs vs ${overallAvg} lbs overall).`,
          detail:`Based on ${arr.length} catches in these conditions.`});
      }
    });

    const morningCatches=catches.filter(c=>c.time&&c.time>="05:00"&&c.time<="09:00");
    const eveningCatches=catches.filter(c=>c.time&&c.time>="17:00"&&c.time<="21:00");
    const midCatches=catches.filter(c=>c.time&&c.time>="10:00"&&c.time<="16:00");
    const periods=[["🌅 Dawn (5–9am)",morningCatches],["🌞 Midday (10am–4pm)",midCatches],["🌇 Evening (5–9pm)",eveningCatches]];
    const timed=periods.filter(([,arr])=>arr.length>=2);
    if(timed.length>=2){
      const best=timed.reduce((a,b)=>{
        const avgA=a[1].reduce((x,c)=>x+c.weight,0)/a[1].length;
        const avgB=b[1].reduce((x,c)=>x+c.weight,0)/b[1].length;
        return avgB>avgA?b:a;
      });
      const bestAvg=(best[1].reduce((a,c)=>a+c.weight,0)/best[1].length).toFixed(1);
      if(parseFloat(bestAvg)>parseFloat((totalWeight/catches.length).toFixed(1))*1.1){
        insights.push({icon:"⏰",type:"time",confidence:"high",
          text:`Your best catches happen during ${best[0]} — averaging ${bestAvg} lbs.`,
          detail:`${best[1].length} catches recorded in this window.`});
      }
    }

    if(Object.keys(byDepth).length>=2){
      const best=Object.entries(byDepth).sort((a,b)=>{
        const avgA=a[1].reduce((x,c)=>x+c.weight,0)/a[1].length;
        const avgB=b[1].reduce((x,c)=>x+c.weight,0)/b[1].length;
        return avgB-avgA;
      })[0];
      if(best&&best[1].length>=2){
        const avg=(best[1].reduce((a,c)=>a+c.weight,0)/best[1].length).toFixed(1);
        insights.push({icon:"📏",type:"depth",confidence:"high",
          text:`You catch larger fish at ${best[0]} depth — averaging ${avg} lbs.`,
          detail:`Your best depth zone based on ${best[1].length} recorded catches.`});
      }
    }

    if(Object.keys(byMoon).length>=2){
      const best=Object.entries(byMoon).sort((a,b)=>{
        const avgA=a[1].reduce((x,c)=>x+c.weight,0)/a[1].length;
        const avgB=b[1].reduce((x,c)=>x+c.weight,0)/b[1].length;
        return avgB-avgA;
      })[0];
      if(best&&best[1].length>=2){
        const avg=(best[1].reduce((a,c)=>a+c.weight,0)/best[1].length).toFixed(1);
        insights.push({icon:"🌙",type:"moon",confidence:"medium",
          text:`During ${best[0]} your avg catch is ${avg} lbs — your personal peak moon phase.`,
          detail:`${best[1].length} catches logged under this moon phase.`});
      }
    }

    if(baitSuccess.length>=2){
      const topBait=baitSuccess[0];
      const topByWeight=[...baitSuccess].sort((a,b)=>parseFloat(b.avgWeight)-parseFloat(a.avgWeight))[0];
      if(topBait.bait!==topByWeight.bait&&topByWeight.count>=2){
        insights.push({icon:"🎣",type:"bait",confidence:"high",
          text:`${topBait.bait} catches the most fish (${topBait.count}), but ${topByWeight.bait} produces heavier fish (avg ${topByWeight.avgWeight} lbs).`,
          detail:"Consider switching to the heavier-producing bait when targeting personal bests."});
      } else {
        insights.push({icon:"🎣",type:"bait",confidence:"high",
          text:`${topBait.bait} is your most successful bait — ${topBait.count} catches, averaging ${topBait.avgWeight} lbs.`,
          detail:`${topBait.pct}% of your total catch log.`});
      }
    }

    if(Object.keys(byLocation).length>=2){
      const byW=Object.entries(byLocation).map(([l,arr])=>({
        loc:l,count:arr.length,avgW:(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1)
      })).sort((a,b)=>parseFloat(b.avgW)-parseFloat(a.avgW));
      if(byW[0].count>=2){
        insights.push({icon:"📍",type:"location",confidence:"high",
          text:`${byW[0].loc} produces your heaviest fish — avg ${byW[0].avgW} lbs across ${byW[0].count} catches.`,
          detail:`${byW.length} locations fished. This is your most productive water by weight.`});
      }
    }

    Object.entries(bySpecies).forEach(([sp,arr])=>{
      if(arr.length<3)return;
      const timed=arr.filter(c=>c.time);
      if(timed.length<2)return;
      const eveningArr=timed.filter(c=>c.time>="17:00");
      const morningArr=timed.filter(c=>c.time<="10:00");
      if(eveningArr.length>morningArr.length&&eveningArr.length>=2){
        const pct=Math.round((eveningArr.length/timed.length)*100);
        insights.push({icon:"🌇",type:"species",confidence:"medium",
          text:`${pct}% of your ${sp} catches happen after 5 PM — an evening feeder in your waters.`,
          detail:`${timed.length} timed ${sp} catches analysed.`});
      } else if(morningArr.length>=2){
        const pct=Math.round((morningArr.length/timed.length)*100);
        insights.push({icon:"🌅",type:"species",confidence:"medium",
          text:`${pct}% of your ${sp} catches happen before 10 AM — hit the water early.`,
          detail:`${timed.length} timed ${sp} catches analysed.`});
      }
    });

    const withPressure=catches.filter(c=>c.pressure&&parseFloat(c.pressure)>0);
    if(withPressure.length>=4){
      const high=withPressure.filter(c=>parseFloat(c.pressure)>=1015);
      const low=withPressure.filter(c=>parseFloat(c.pressure)<1010);
      if(high.length>=2&&low.length>=2){
        const highAvg=(high.reduce((a,c)=>a+c.weight,0)/high.length).toFixed(1);
        const lowAvg=(low.reduce((a,c)=>a+c.weight,0)/low.length).toFixed(1);
        const better=parseFloat(highAvg)>parseFloat(lowAvg)?"high":"low";
        insights.push({icon:"🌡️",type:"pressure",confidence:"medium",
          text:`You catch heavier fish under ${better} pressure — avg ${better==="high"?highAvg:lowAvg} lbs vs ${better==="high"?lowAvg:highAvg} lbs on the other side.`,
          detail:`${high.length} high-pressure catches (≥1015 hPa) vs ${low.length} low-pressure (<1010 hPa).`});
      }
    }
    return insights.slice(0,8);
  }

  const insights=generateInsights();

  function MiniBar({pct,color,h=6}){
    return(<div style={{flex:1,height:h,background:T.border,borderRadius:3,overflow:"hidden"}}>
      <div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:color||T.accent,borderRadius:3,transition:"width .5s ease"}}/>
    </div>);
  }
  function StatCard({icon,label,value,sub,color}){
    return(<Card hover style={{padding:"14px 16px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
        <div style={{color:T.muted,fontSize:11,fontWeight:600}}>{label}</div>
        <div style={{fontSize:18}}>{icon}</div>
      </div>
      <div style={{color:color||T.text,fontSize:20,fontWeight:800,marginBottom:sub?2:0}}>{value}</div>
      {sub&&<div style={{color:T.muted,fontSize:11}}>{sub}</div>}
    </Card>);
  }

  const TABS=[["overview","📊 Overview"],["intelligence","🧠 Insights"],["conditions","🌦️ Conditions"],["personal","🏅 Bests"],["seasonal","📅 Seasonal"]];

  return(
    <div>
      <div style={{color:T.text,fontSize:18,fontWeight:700,marginBottom:16}}>📊 Fishing Analytics</div>
      <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
        {TABS.map(([t,l])=>(
          <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:tab===t?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"9px 18px",fontSize:12,cursor:"pointer",fontWeight:tab===t?700:400}}>{l}</button>
        ))}
      </div>

      {/* ══ OVERVIEW ══ */}
      {tab==="overview"&&(<>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:16}}>
          <StatCard icon="🎣" label="Total Catches"   value={catches.length}                   color={T.accent}/>
          <StatCard icon="⚖️" label="Total Weight"    value={`${totalWeight.toFixed(1)} lbs`} color={T.accentB}/>
          <StatCard icon="🐟" label="Species Caught"  value={Object.keys(bySpecies).length}   sub={`${speciesCompletion}% of all species`} color={T.accentD}/>
          <StatCard icon="📍" label="Lakes & Rivers"  value={Object.keys(byLocation).length}  color={T.accentE}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>⏰ Catches by Hour</div>
            <div style={{display:"flex",alignItems:"flex-end",gap:2,height:80,marginBottom:8}}>
              {byHour.map((n,h)=>(
                <div key={h} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center"}}>
                  <div style={{flex:1,width:"100%",background:n?(h===peakHour?T.accentC:T.accent):"transparent",borderRadius:"2px 2px 0 0",height:`${(n/maxHour)*100}%`,minHeight:n?2:0,opacity:.75}}/>
                  {h%6===0&&<div style={{color:T.dim,fontSize:7,marginTop:2}}>{h}h</div>}
                </div>
              ))}
            </div>
            {peakHour!==null&&<div style={{color:T.muted,fontSize:11}}>Peak: <span style={{color:T.accentC,fontWeight:700}}>{peakHour}:00 {peakHour<12?"AM":"PM"}</span></div>}
          </Card>
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>🐟 Top Species</div>
            {spEntries.slice(0,6).map(([sp,arr])=>{
              const info=SPECIES[sp]||{};
              const pct=Math.round((arr.length/catches.length)*100);
              return(
                <div key={sp} style={{marginBottom:8}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                    <span style={{color:info.color||T.accent,fontSize:11,fontWeight:600}}>{sp}</span>
                    <span style={{color:T.muted,fontSize:10}}>{arr.length} · {pct}%</span>
                  </div>
                  <MiniBar pct={pct} color={info.color||T.accent}/>
                </div>
              );
            })}
          </Card>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12}}>
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:10}}>🌤️ Best Conditions</div>
            {Object.entries(byWeather).sort((a,b)=>b[1].length-a[1].length).slice(0,5).map(([w,arr])=>{
              const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
              return(
                <div key={w} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${T.border}`}}>
                  <span style={{color:T.muted,fontSize:11}}>{w}</span>
                  <div style={{textAlign:"right"}}>
                    <span style={{color:T.text,fontWeight:600,fontSize:11}}>{arr.length}</span>
                    <span style={{color:T.dim,fontSize:10,marginLeft:6}}>{avg} lbs avg</span>
                  </div>
                </div>
              );
            })}
          </Card>
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:10}}>📍 Top Locations</div>
            {Object.entries(byLocation).sort((a,b)=>b[1].length-a[1].length).slice(0,5).map(([l,arr])=>(
              <div key={l} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${T.border}`}}>
                <span style={{color:T.muted,fontSize:11,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"70%"}}>{l}</span>
                <span style={{color:T.text,fontWeight:600,fontSize:11}}>{arr.length}</span>
              </div>
            ))}
          </Card>
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:10}}>🍁 By Province</div>
            {Object.entries(byProvince).sort((a,b)=>b[1]-a[1]).map(([pv,n])=>(
              <div key={pv} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${T.border}`}}>
                <span style={{color:T.muted,fontSize:11}}>{PROVINCES.find(p=>p.code===pv)?.name||pv}</span>
                <span style={{color:T.text,fontWeight:600,fontSize:11}}>{n}</span>
              </div>
            ))}
          </Card>
        </div>
      </>)}

      {/* ══ SMART INSIGHTS ══ */}
      {tab==="intelligence"&&(<>
        <Card style={{marginBottom:16,background:"linear-gradient(135deg,#0d1f3a,#0d2a10)",border:glowBorder(T.accent,.3)}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:4}}>
            <div style={{fontSize:28}}>🧠</div>
            <div>
              <div style={{color:T.text,fontWeight:700,fontSize:15}}>Smart Catch Intelligence</div>
              <div style={{color:T.muted,fontSize:12}}>Patterns discovered from your {catches.length} logged catches. Log more catches with conditions (depth, temp, moon) for deeper insights.</div>
            </div>
          </div>
        </Card>
        {insights.length===0?(
          <div style={{textAlign:"center",padding:"40px 0"}}>
            <div style={{fontSize:40,marginBottom:12}}>🔍</div>
            <div style={{color:T.text,fontSize:15,fontWeight:600,marginBottom:8}}>Not enough data yet</div>
            <div style={{color:T.muted,fontSize:13}}>Log at least 5 catches with weather, time, and location to unlock pattern insights.</div>
          </div>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {insights.map((ins,i)=>(
              <div key={i} className="anim-fade-up" style={{animationDelay:`${i*.06}s`,opacity:0,background:T.card,border:`1px solid ${ins.confidence==="high"?T.accent+"40":T.border}`,borderRadius:14,padding:"16px 18px",display:"flex",gap:14,alignItems:"flex-start"}}>
                <div style={{width:44,height:44,borderRadius:12,background:ins.confidence==="high"?`rgba(${rgb(T.accent)},.12)`:`rgba(${rgb(T.accentC)},.1)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>{ins.icon}</div>
                <div style={{flex:1}}>
                  <div style={{color:T.text,fontWeight:600,fontSize:13,lineHeight:1.5,marginBottom:4}}>{ins.text}</div>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <span style={{color:T.muted,fontSize:11}}>{ins.detail}</span>
                    <span style={{background:ins.confidence==="high"?`rgba(${rgb(T.accentD)},.12)`:`rgba(${rgb(T.accentC)},.1)`,color:ins.confidence==="high"?T.accentD:T.accentC,border:`1px solid ${ins.confidence==="high"?T.accentD+"40":T.accentC+"40"}`,borderRadius:6,padding:"1px 8px",fontSize:9,fontWeight:700,textTransform:"uppercase"}}>{ins.confidence} confidence</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {/* Species correlation table */}
        {spEntries.length>=2&&(
          <Card style={{marginTop:16}}>
            <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>🐟 Species × Conditions Matrix</div>
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
                <thead>
                  <tr style={{borderBottom:`1px solid ${T.border}`}}>
                    {["Species","Catches","Avg Weight","Best Weather","Best Time","Best Bait"].map(h=>(
                      <th key={h} style={{color:T.dim,fontWeight:700,textAlign:"left",padding:"6px 8px",fontSize:10,textTransform:"uppercase",letterSpacing:".06em"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {spEntries.slice(0,8).map(([sp,arr])=>{
                    const info=SPECIES[sp]||{};
                    const avgW=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
                    const weatherMap={};arr.forEach(c=>{if(c.weather)weatherMap[c.weather]=(weatherMap[c.weather]||0)+1;});
                    const bestWx=Object.entries(weatherMap).sort((a,b)=>b[1]-a[1])[0];
                    const timeArr=arr.filter(c=>c.time).map(c=>parseInt(c.time.slice(0,2))).filter(h=>!isNaN(h));
                    const avgH=timeArr.length?Math.round(timeArr.reduce((a,b)=>a+b,0)/timeArr.length):null;
                    const baitMap={};arr.forEach(c=>{if(c.bait)baitMap[c.bait]=(baitMap[c.bait]||0)+1;});
                    const bestBait=Object.entries(baitMap).sort((a,b)=>b[1]-a[1])[0];
                    return(
                      <tr key={sp} style={{borderBottom:`1px solid ${T.border}`}}>
                        <td style={{padding:"8px 8px",color:info.color||T.accent,fontWeight:600}}>{sp}</td>
                        <td style={{padding:"8px 8px",color:T.text}}>{arr.length}</td>
                        <td style={{padding:"8px 8px",color:T.text,fontWeight:600}}>{avgW} lbs</td>
                        <td style={{padding:"8px 8px",color:T.muted}}>{bestWx?bestWx[0].slice(0,18):"—"}</td>
                        <td style={{padding:"8px 8px",color:T.muted}}>{avgH!==null?`${avgH}:00 ${avgH<12?"AM":"PM"}`:"—"}</td>
                        <td style={{padding:"8px 8px",color:T.muted}}>{bestBait?bestBait[0]:"—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </>)}

      {/* ══ CONDITIONS ══ */}
      {tab==="conditions"&&(<>
        <Card style={{marginBottom:16,background:"linear-gradient(135deg,#0d1a2e,#0d2210)"}}>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:4}}>🌦️ Historical Weather Analysis</div>
          <div style={{color:T.muted,fontSize:12}}>Catch conditions logged over time. Expand "Advanced Conditions" when logging catches to unlock deeper analysis.</div>
        </Card>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
          {/* Moon phase breakdown */}
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:12}}>🌙 Catches by Moon Phase</div>
            {Object.keys(byMoon).length===0?<div style={{color:T.muted,fontSize:12}}>Log catches with moon phase data to see patterns.</div>:(
              Object.entries(byMoon).sort((a,b)=>b[1].length-a[1].length).map(([moon,arr])=>{
                const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
                const pct=Math.round((arr.length/catches.filter(c=>c.moonPhase).length)*100);
                return(
                  <div key={moon} style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3,flexWrap:"wrap",gap:4}}>
                      <span style={{color:T.text,fontSize:12,fontWeight:600}}>{moon}</span>
                      <div style={{display:"flex",gap:10}}>
                        <span style={{color:T.muted,fontSize:11}}>{arr.length} catches</span>
                        <span style={{color:T.accentC,fontSize:11,fontWeight:600}}>{avg} lbs avg</span>
                      </div>
                    </div>
                    <MiniBar pct={pct} color={"#a78bfa"}/>
                  </div>
                );
              })
            )}
          </Card>
          {/* Depth analysis */}
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:12}}>📏 Catches by Depth</div>
            {Object.keys(byDepth).length===0?<div style={{color:T.muted,fontSize:12}}>Log depth when catching fish to see which zone produces best.</div>:(
              Object.entries(byDepth).sort((a,b)=>{
                const avgA=a[1].reduce((x,c)=>x+c.weight,0)/a[1].length;
                const avgB=b[1].reduce((x,c)=>x+c.weight,0)/b[1].length;
                return avgB-avgA;
              }).map(([d,arr])=>{
                const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
                const pct=Math.round((arr.length/catches.filter(c=>c.depth).length)*100);
                return(
                  <div key={d} style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span style={{color:T.text,fontSize:12,fontWeight:600}}>{d}</span>
                      <div style={{display:"flex",gap:10}}>
                        <span style={{color:T.muted,fontSize:11}}>{arr.length} catches</span>
                        <span style={{color:T.accentD,fontSize:11,fontWeight:600}}>{avg} lbs avg</span>
                      </div>
                    </div>
                    <MiniBar pct={pct} color={T.accentD}/>
                  </div>
                );
              })
            )}
          </Card>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
          {/* Pressure analysis */}
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:12}}>🌡️ Barometric Pressure</div>
            {catches.filter(c=>c.pressure).length<2?<div style={{color:T.muted,fontSize:12}}>Log pressure data (auto-filled from weather) to see patterns.</div>:(()=>{
              const withP=catches.filter(c=>c.pressure&&parseFloat(c.pressure)>0);
              const high=withP.filter(c=>parseFloat(c.pressure)>=1015);
              const mid=withP.filter(c=>parseFloat(c.pressure)>=1005&&parseFloat(c.pressure)<1015);
              const low=withP.filter(c=>parseFloat(c.pressure)<1005);
              return([["🔺 High (≥1015)",high,"#06ffa5"],["➡️ Normal (1005–1015)",mid,T.accentC],["🔻 Low (<1005)",low,"#ff6b6b"]].map(([label,arr,col])=>{
                if(arr.length===0)return null;
                const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
                return(
                  <div key={label} style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span style={{color:T.text,fontSize:12}}>{label}</span>
                      <div style={{display:"flex",gap:10}}>
                        <span style={{color:T.muted,fontSize:11}}>{arr.length} catches</span>
                        <span style={{color:col,fontSize:11,fontWeight:600}}>{avg} lbs avg</span>
                      </div>
                    </div>
                    <MiniBar pct={Math.round((arr.length/withP.length)*100)} color={col}/>
                  </div>
                );
              }));
            })()}
          </Card>
          {/* Air temp zones */}
          <Card>
            <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:12}}>🌡️ Air Temperature Zones</div>
            {catches.filter(c=>c.airTemp).length<2?<div style={{color:T.muted,fontSize:12}}>Auto-filled from weather API when you log catches.</div>:(()=>{
              const withT=catches.filter(c=>c.airTemp&&parseFloat(c.airTemp)>-50);
              const cold=withT.filter(c=>parseFloat(c.airTemp)<10);
              const mild=withT.filter(c=>parseFloat(c.airTemp)>=10&&parseFloat(c.airTemp)<20);
              const warm=withT.filter(c=>parseFloat(c.airTemp)>=20);
              return([["❄️ Cold (<10°C)",cold,"#00d4ff"],["🌤️ Mild (10–20°C)",mild,T.accentC],["☀️ Warm (>20°C)",warm,"#ff6b6b"]].map(([label,arr,col])=>{
                if(arr.length===0)return null;
                const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
                return(
                  <div key={label} style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span style={{color:T.text,fontSize:12}}>{label}</span>
                      <div style={{display:"flex",gap:10}}>
                        <span style={{color:T.muted,fontSize:11}}>{arr.length} catches</span>
                        <span style={{color:col,fontSize:11,fontWeight:600}}>{avg} lbs avg</span>
                      </div>
                    </div>
                    <MiniBar pct={Math.round((arr.length/withT.length)*100)} color={col}/>
                  </div>
                );
              }));
            })()}
          </Card>
        </div>
        {/* Water condition vs weight */}
        <Card>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>💧 Water Condition Analysis</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
            {Object.entries(byWater).sort((a,b)=>b[1].length-a[1].length).map(([w,arr])=>{
              const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
              const max=Math.max(...arr.map(c=>c.weight));
              return(
                <div key={w} style={{background:T.bg,borderRadius:10,padding:"10px 12px",border:`1px solid ${T.border}`}}>
                  <div style={{color:T.text,fontWeight:600,fontSize:12,marginBottom:4}}>{w}</div>
                  <div style={{color:T.accent,fontSize:16,fontWeight:700}}>{arr.length}</div>
                  <div style={{color:T.muted,fontSize:10,marginBottom:4}}>catches</div>
                  <div style={{color:T.muted,fontSize:11}}>avg: <span style={{color:T.accentC,fontWeight:600}}>{avg} lbs</span></div>
                  <div style={{color:T.muted,fontSize:11}}>best: <span style={{color:T.accentD,fontWeight:600}}>{max} lbs</span></div>
                </div>
              );
            })}
          </div>
        </Card>
      </>)}

      {/* ══ PERSONAL BESTS ══ */}
      {tab==="personal"&&(<>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:16}}>
          <Card glow={T.accentC} style={{padding:"18px 16px",textAlign:"center"}}>
            <div style={{fontSize:28,marginBottom:8}}>⚖️</div>
            <div style={{color:T.muted,fontSize:10,marginBottom:4,textTransform:"uppercase",letterSpacing:".08em",fontWeight:700}}>Heaviest Fish</div>
            <div style={{color:T.accentC,fontSize:30,fontWeight:800}}>{heaviest.weight} lbs</div>
            <div style={{display:"flex",justifyContent:"center",margin:"8px 0"}}><FishSVG species={heaviest.species} size={70}/></div>
            <div style={{color:SPECIES[heaviest.species]?.color||T.accent,fontWeight:700,fontSize:13}}>{heaviest.species}</div>
            <div style={{color:T.muted,fontSize:11,marginTop:2}}>{heaviest.location} · {heaviest.date}</div>
            {heaviest.weather&&<div style={{color:T.muted,fontSize:10,marginTop:2}}>{heaviest.weather}</div>}
          </Card>
          <Card glow={T.accent} style={{padding:"18px 16px",textAlign:"center"}}>
            <div style={{fontSize:28,marginBottom:8}}>📏</div>
            <div style={{color:T.muted,fontSize:10,marginBottom:4,textTransform:"uppercase",letterSpacing:".08em",fontWeight:700}}>Longest Fish</div>
            <div style={{color:T.accent,fontSize:30,fontWeight:800}}>{longest.length}"</div>
            <div style={{display:"flex",justifyContent:"center",margin:"8px 0"}}><FishSVG species={longest.species} size={70}/></div>
            <div style={{color:SPECIES[longest.species]?.color||T.accent,fontWeight:700,fontSize:13}}>{longest.species}</div>
            <div style={{color:T.muted,fontSize:11,marginTop:2}}>{longest.location} · {longest.date}</div>
            {longest.depth&&<div style={{color:T.muted,fontSize:10,marginTop:2}}>📏 {longest.depth} ft depth</div>}
          </Card>
          <Card glow={T.accentD} style={{padding:"18px 16px",textAlign:"center"}}>
            <div style={{fontSize:28,marginBottom:8}}>🎣</div>
            <div style={{color:T.muted,fontSize:10,marginBottom:4,textTransform:"uppercase",letterSpacing:".08em",fontWeight:700}}>Most Catches / Day</div>
            <div style={{color:T.accentD,fontSize:30,fontWeight:800}}>{bestDay?bestDay[1]:0}</div>
            <div style={{color:T.muted,fontSize:13,marginTop:6}}>fish in one day</div>
            {bestDay&&<div style={{color:T.muted,fontSize:11,marginTop:4}}>{bestDay[0]}</div>}
          </Card>
        </div>
        {/* Personal bests per species */}
        <Card>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>🏅 Personal Best Per Species</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
            {spEntries.map(([sp,arr])=>{
              const info=SPECIES[sp]||{};
              const best=arr.reduce((a,c)=>c.weight>a.weight?c:a,arr[0]);
              const pct=Math.min(100,Math.round((best.weight/(info.maxWeight||20))*100));
              return(
                <div key={sp} style={{background:T.bg,borderRadius:10,padding:"10px",border:`1px solid ${T.border}`}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                    <FishSVG species={sp} size={32}/>
                    <div style={{color:info.color||T.accent,fontSize:10,fontWeight:700,lineHeight:1.2}}>{sp}</div>
                  </div>
                  <div style={{color:T.text,fontSize:16,fontWeight:700,marginBottom:4}}>{best.weight} lbs</div>
                  <div style={{height:4,background:T.border,borderRadius:2,marginBottom:4}}>
                    <div style={{height:"100%",width:`${pct}%`,background:info.color||T.accent,borderRadius:2}}/>
                  </div>
                  <div style={{color:T.dim,fontSize:9}}>{pct}% of species max</div>
                  {best.weather&&<div style={{color:T.dim,fontSize:9,marginTop:2}}>{best.weather}</div>}
                </div>
              );
            })}
          </div>
        </Card>
      </>)}

      {/* ══ SEASONAL ══ */}
      {tab==="seasonal"&&(<>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:16}}>
          <StatCard icon="📅" label="Best Month"    value={bestMonth?MONTH_NAMES[parseInt(bestMonth[0].slice(5))]:"—"} sub={bestMonth?`${bestMonth[1].length} catches`:""} color={T.accent}/>
          <StatCard icon="🌤️" label="Best Weather"  value={topWeather?topWeather[0].split(" ").slice(1).join(" "):"—"} sub={topWeather?`${topWeather[1].length} catches`:""} color={T.accentC}/>
          <StatCard icon="📍" label="Best Location" value={topLocation?topLocation[0]:"—"} sub={topLocation?`${topLocation[1].length} catches`:""} color={T.accentD}/>
          <StatCard icon="🎣" label="Top Bait"      value={baitSuccess[0]?.bait||"—"} sub={baitSuccess[0]?`${baitSuccess[0].count} catches`:""} color={T.accentB}/>
        </div>
        {/* Monthly chart */}
        <Card style={{marginBottom:16}}>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:14}}>📅 Monthly Catch Volume</div>
          {monthEntries.length===0?<div style={{color:T.muted,fontSize:12}}>No dated catches yet.</div>:(()=>{
            const maxM=Math.max(...monthEntries.map(([,arr])=>arr.length),1);
            return(
              <div style={{display:"flex",gap:4,alignItems:"flex-end",height:90}}>
                {monthEntries.map(([m,arr])=>{
                  const isB=m===bestMonth?.[0];
                  const pct=(arr.length/maxM)*100;
                  const label=MONTH_NAMES[parseInt(m.slice(5))]+" '"+m.slice(2,4);
                  return(
                    <div key={m} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                      <div style={{color:T.muted,fontSize:8,fontWeight:600}}>{arr.length}</div>
                      <div style={{flex:1,width:"100%",background:isB?T.accentC:T.accent,borderRadius:"3px 3px 0 0",height:`${pct}%`,minHeight:4,opacity:isB?1:.65,boxShadow:isB?glowBox(T.accentC,.4):"none"}}/>
                      <div style={{color:T.dim,fontSize:8,textAlign:"center",lineHeight:1.2}}>{label}</div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </Card>
        {/* Bait × avg weight */}
        <Card style={{marginBottom:16}}>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>🎣 Bait Success Rates</div>
          {baitSuccess.slice(0,8).map(({bait,count,avgWeight,pct,maxWeight})=>(
            <div key={bait} style={{marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:3,flexWrap:"wrap",gap:4}}>
                <span style={{color:T.text,fontSize:12,fontWeight:600}}>{bait}</span>
                <div style={{display:"flex",gap:10}}>
                  <span style={{color:T.muted,fontSize:11}}>{count} catches · {pct}%</span>
                  <span style={{color:T.accentC,fontSize:11,fontWeight:600}}>avg {avgWeight} lbs</span>
                  <span style={{color:T.accentD,fontSize:11}}>best {maxWeight} lbs</span>
                </div>
              </div>
              <MiniBar pct={pct} color={T.accent}/>
            </div>
          ))}
        </Card>
        {/* Location performance table */}
        <Card>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>📍 Location Performance</div>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
              <thead>
                <tr style={{borderBottom:`1px solid ${T.border}`}}>
                  {["Location","Catches","Avg lbs","Best lbs","Species","Catch Rate"].map(h=>(
                    <th key={h} style={{color:T.dim,fontWeight:700,textAlign:"left",padding:"6px 8px",fontSize:10,textTransform:"uppercase"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(byLocation).sort((a,b)=>b[1].length-a[1].length).slice(0,10).map(([loc,arr])=>{
                  const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
                  const max=Math.max(...arr.map(c=>c.weight));
                  const species=[...new Set(arr.map(c=>c.species))].length;
                  const pct=Math.round((arr.length/catches.length)*100);
                  return(
                    <tr key={loc} style={{borderBottom:`1px solid ${T.border}`}}>
                      <td style={{padding:"8px 8px",color:T.accent,fontWeight:600,maxWidth:140,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{loc}</td>
                      <td style={{padding:"8px 8px",color:T.text,fontWeight:600}}>{arr.length}</td>
                      <td style={{padding:"8px 8px",color:T.accentC,fontWeight:600}}>{avg}</td>
                      <td style={{padding:"8px 8px",color:T.accentD,fontWeight:600}}>{max}</td>
                      <td style={{padding:"8px 8px",color:T.text}}>{species}</td>
                      <td style={{padding:"8px 8px"}}>
                        <div style={{display:"flex",alignItems:"center",gap:6}}>
                          <MiniBar pct={pct} color={T.accent}/>
                          <span style={{color:T.muted,fontSize:10,width:26}}>{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </>)}
    </div>
  );
}

function CatchMapPage({catches, user}){
  const mapContainerRef = useRef(null);
  const mapInstanceRef  = useRef(null);
  const markersRef      = useRef([]);
  const layersRef       = useRef([]);
  const[loaded,    setLoaded]    = useState(false);
  const[filter,    setFilter]    = useState("mine");
  const[showHeat,  setShowHeat]  = useState(false);
  const[mapStyle,  setMapStyle]  = useState("dark");
  const[secretIds, setSecretIds] = useState([]);
  const[infoFish,  setInfoFish]  = useState(null);

  const TILES = {
    dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    topo: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    sat:  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  };

  function pinColor(c){
    const sp = SPECIES[c.species]||{};
    if(sp.rare)      return "#a78bfa";
    if(isTrophy(c))  return "#ffd166";
    if(c._ismine)    return "#00d4ff";
    return "#06ffa5";
  }

  useEffect(()=>{
    if(window.L){ setLoaded(true); return; }
    if(!document.getElementById("leaflet-css")){
      const link = document.createElement("link");
      link.id = "leaflet-css"; link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
    if(!document.getElementById("leaflet-js")){
      const s = document.createElement("script");
      s.id = "leaflet-js";
      s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.onload  = () => setLoaded(true);
      s.onerror = () => console.error("Leaflet failed to load");
      document.head.appendChild(s);
    } else {
      if(window.L){ setLoaded(true); }
      else {
        const check = setInterval(()=>{ if(window.L){ clearInterval(check); setLoaded(true); }}, 100);
        setTimeout(()=>clearInterval(check), 8000);
      }
    }
    if(!document.getElementById("rna-map-css")){
      const style = document.createElement("style");
      style.id = "rna-map-css";
      style.textContent = `
        .rna-popup .leaflet-popup-content-wrapper{background:#1c2333!important;border:1px solid #30363d!important;border-radius:12px!important;padding:0!important;box-shadow:0 8px 32px rgba(0,0,0,.6)!important}
        .rna-popup .leaflet-popup-tip{background:#1c2333!important}
        .rna-popup .leaflet-popup-content{margin:0!important}
        .leaflet-control-zoom{border:1px solid #30363d!important}
        .leaflet-control-zoom a{background:#1c2333!important;color:#f0f6fc!important;border-color:#30363d!important}
        .leaflet-control-zoom a:hover{background:#212a3e!important;color:#00d4ff!important}
        .leaflet-control-attribution{background:rgba(13,17,23,.7)!important;color:#9198a1!important;font-size:9px!important}
        @keyframes pinGlow{0%,100%{box-shadow:0 0 6px currentColor}50%{box-shadow:0 0 18px currentColor,0 0 32px currentColor}}
      `;
      document.head.appendChild(style);
    }
  }, []);

  useEffect(()=>{
    if(!loaded || !window.L || !mapContainerRef.current) return;
    const L = window.L;
    if(!mapInstanceRef.current){
      try{
        mapInstanceRef.current = L.map(mapContainerRef.current, {
          center:[54, -96], zoom:4,
          zoomControl:true, attributionControl:true,
        });
      } catch(e){ return; }
    }
    const map = mapInstanceRef.current;
    if(map._currentTile) map.removeLayer(map._currentTile);
    map._currentTile = L.tileLayer(TILES[mapStyle], {maxZoom:18}).addTo(map);
    markersRef.current.forEach(m => { try{ map.removeLayer(m); }catch{} });
    layersRef.current.forEach(m  => { try{ map.removeLayer(m); }catch{} });
    markersRef.current = [];
    layersRef.current  = [];
    const myCatches = catches.map(c=>({...c, _ismine:true}));
    const commCatches = filter==="mine" ? [] :
      DB.users.filter(u=>u.id!==user.id).flatMap(u=>
        (DB.catches[u.id]||[]).map(c=>({...c, _user:u, _ismine:false}))
      );
    const allCatches = [...myCatches, ...commCatches];
    const mappable = allCatches.filter(c => LOCATION_COORDS[c.location]);
    const locGroups = {};
    mappable.forEach(c=>{
      const k = c.location;
      if(!locGroups[k]) locGroups[k]={coords:LOCATION_COORDS[k], catches:[]};
      locGroups[k].catches.push(c);
    });
    if(showHeat){
      Object.values(locGroups).forEach(({coords,catches:lc})=>{
        const intensity = Math.min(lc.length / 5, 1);
        const circle = L.circle([coords.lat, coords.lng], {
          radius: 8000 + lc.length * 4000,
          color:"transparent",
          fillColor:`rgba(255,80,0,${0.06 + intensity*0.22})`,
          fillOpacity:1, weight:0,
        }).addTo(map);
        layersRef.current.push(circle);
      });
    }
    Object.entries(locGroups).forEach(([loc,{coords,catches:lc}])=>{
      if(lc.length < 2) return;
      const label = L.marker([coords.lat, coords.lng], {
        icon: L.divIcon({
          html:`<div style="background:rgba(13,17,23,.82);color:#00d4ff;border:1px solid rgba(0,212,255,.3);border-radius:20px;padding:2px 9px;font-size:10px;font-weight:700;white-space:nowrap;pointer-events:none">${lc.length}</div>`,
          className:"", iconAnchor:[0,-8],
        }),
        interactive:false, zIndexOffset:-500,
      }).addTo(map);
      layersRef.current.push(label);
    });
    mappable.forEach(c=>{
      const coords = LOCATION_COORDS[c.location];
      const sp     = SPECIES[c.species]||{};
      const col    = pinColor(c);
      const trophy = isTrophy(c);
      const secret = secretIds.includes(c.id);
      const size   = trophy ? 16 : 12;
      const icon   = L.divIcon({
        html:`<div style="width:${size}px;height:${size}px;border-radius:50%;background:${secret?"#444":col};border:2px solid ${secret?"#666":col};box-shadow:0 0 ${trophy?12:5}px ${col};opacity:${secret?.35:1};cursor:pointer"></div>`,
        className:"", iconSize:[size,size], iconAnchor:[size/2,size/2],
      });
      const marker = L.marker([coords.lat, coords.lng], {icon}).addTo(map);
      const uname  = c._user?.username || user.username;
      marker.bindPopup(`
        <div style="font-family:system-ui;min-width:190px;padding:12px;color:#f0f6fc">
          <div style="color:${sp.color||col};font-weight:800;font-size:14px;margin-bottom:5px">${c.species}</div>
          <div style="color:#d0d8e4;font-size:12px;margin-bottom:3px">⚖️ ${c.weight} lbs &nbsp;·&nbsp; 📏 ${c.length}"</div>
          <div style="color:#9198a1;font-size:11px;margin-bottom:2px">📍 ${c.location}</div>
          <div style="color:#9198a1;font-size:11px;margin-bottom:6px">👤 ${uname} &nbsp;·&nbsp; ${c.date}</div>
          ${c.notes?`<div style="color:#9198a1;font-size:11px;font-style:italic;border-top:1px solid #30363d;padding-top:6px">"${c.notes.slice(0,90)}${c.notes.length>90?"…":""}"</div>`:""}
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">
            ${trophy?`<span style="background:rgba(255,209,102,.15);color:#ffd166;border:1px solid rgba(255,209,102,.3);border-radius:4px;padding:1px 6px;font-size:10px;font-weight:700">🏆 Trophy</span>`:""}
            ${sp.rare?`<span style="background:rgba(167,139,250,.15);color:#a78bfa;border:1px solid rgba(167,139,250,.3);border-radius:4px;padding:1px 6px;font-size:10px;font-weight:700">⭐ Rare</span>`:""}
          </div>
        </div>
      `, {className:"rna-popup"});
      marker.on("click", ()=> setInfoFish(c));
      markersRef.current.push(marker);
    });
    setTimeout(()=>{ try{ map.invalidateSize(); }catch{} }, 150);
  }, [loaded, filter, showHeat, mapStyle, secretIds, catches]);

  useEffect(()=>{
    return ()=>{
      if(mapInstanceRef.current){
        try{ mapInstanceRef.current.remove(); }catch{}
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const myMapped   = catches.filter(c=>LOCATION_COORDS[c.location]);
  const uniqueLocs = [...new Set(myMapped.map(c=>c.location))];
  const hotspot    = Object.entries(
    myMapped.reduce((a,c)=>{a[c.location]=(a[c.location]||0)+1;return a;},{})
  ).sort((a,b)=>b[1]-a[1])[0];

  return(
    <div style={{display:"flex",flexDirection:"column",gap:0}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{color:T.text,fontSize:18,fontWeight:700}}>🗺️ Catch Map</div>
          <div style={{color:T.muted,fontSize:12,marginTop:2}}>
            {myMapped.length} catches mapped · {uniqueLocs.length} locations
            {hotspot&&<span> · 🔥 Hotspot: <span style={{color:T.accent,fontWeight:700}}>{hotspot[0]}</span></span>}
          </div>
        </div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {[["dark","🌑"],["topo","🏔️"],["sat","🛰️"]].map(([s,icon])=>(
            <button key={s} onClick={()=>setMapStyle(s)} style={{background:mapStyle===s?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:mapStyle===s?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:8,padding:"6px 11px",fontSize:11,cursor:"pointer",fontWeight:mapStyle===s?700:400}}>{icon} {s.charAt(0).toUpperCase()+s.slice(1)}</button>
          ))}
          <button onClick={()=>setShowHeat(h=>!h)} style={{background:showHeat?`linear-gradient(135deg,#ff6000,#cc3300)`:T.card,color:showHeat?"#fff":T.muted,border:`1px solid ${T.border}`,borderRadius:8,padding:"6px 11px",fontSize:11,cursor:"pointer",fontWeight:showHeat?700:400}}>🌡️ Heat</button>
          {["mine","all"].map(f=>(
            <button key={f} onClick={()=>setFilter(f)} style={{background:filter===f?`linear-gradient(135deg,${T.accentD},#008844)`:T.card,color:filter===f?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:8,padding:"6px 11px",fontSize:11,cursor:"pointer",fontWeight:filter===f?700:400}}>{f==="mine"?"🎣 Mine":"🌍 All"}</button>
          ))}
        </div>
      </div>
      <div style={{display:"flex",gap:14,marginBottom:10,flexWrap:"wrap"}}>
        {[["#00d4ff","My catches"],["#06ffa5","Community"],["#ffd166","Trophy"],["#a78bfa","Rare species"]].map(([c,l])=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:5}}>
            <div style={{width:10,height:10,borderRadius:"50%",background:c,boxShadow:`0 0 5px ${c}`}}/>
            <span style={{color:T.muted,fontSize:11}}>{l}</span>
          </div>
        ))}
      </div>
      <div style={{height:480,borderRadius:14,overflow:"hidden",border:`1px solid ${T.border}`,position:"relative",background:"#0d1117"}}>
        {!loaded&&(
          <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,zIndex:10}}>
            <div style={{fontSize:32,animation:"spin 1s linear infinite",display:"inline-block"}}>⟳</div>
            <div style={{color:T.muted,fontSize:13}}>Loading map…</div>
          </div>
        )}
        <div ref={mapContainerRef} style={{width:"100%",height:"100%"}}/>
      </div>
      {infoFish&&(
        <div style={{marginTop:12,background:T.card,border:`1px solid ${pinColor(infoFish)}44`,borderRadius:14,padding:"14px 18px",display:"flex",gap:14,alignItems:"center"}}>
          <FishSVG species={infoFish.species} size={60}/>
          <div style={{flex:1}}>
            <div style={{color:SPECIES[infoFish.species]?.color||T.accent,fontWeight:700,fontSize:15,marginBottom:3}}>{infoFish.species}</div>
            <div style={{color:T.muted,fontSize:12}}>{infoFish.weight} lbs · {infoFish.length}" · {infoFish.location} · {infoFish.date}</div>
            {infoFish.notes&&<div style={{color:T.muted,fontSize:11,fontStyle:"italic",marginTop:4}}>"{infoFish.notes.slice(0,120)}"</div>}
          </div>
          <button onClick={()=>setInfoFish(null)} style={{background:"none",border:"none",color:T.dim,cursor:"pointer",fontSize:18}}>✕</button>
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginTop:12}}>
        {[
          {icon:"📍",label:"Locations Fished",value:uniqueLocs.length,color:T.accent},
          {icon:"🎣",label:"Catches Mapped",  value:myMapped.length,  color:T.accentD},
          {icon:"🏆",label:"Trophies on Map", value:myMapped.filter(isTrophy).length, color:T.accentC},
        ].map(s=>(
          <div key={s.label} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:12,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
            <div style={{fontSize:20}}>{s.icon}</div>
            <div><div style={{color:s.color,fontWeight:700,fontSize:16}}>{s.value}</div><div style={{color:T.muted,fontSize:11}}>{s.label}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}



function ProvinceRegulations({province, userProvince}){
  const[prov,setProv]=useState(province||userProvince||"MB");
  const[tab,setTab]=useState("bag"); // bag | size | notes
  const bl=BAG_LIMITS[prov]||BAG_LIMITS.MB;
  const provCodes=Object.keys(BAG_LIMITS);

  return(
    <div style={{maxWidth:700,margin:"0 auto",padding:"20px 16px"}}>
      <div style={{marginBottom:18}}>
        <div style={{color:T.accent,fontWeight:900,fontSize:22,marginBottom:4}}>📋 Fishing Regulations</div>
        <div style={{color:T.muted,fontSize:13}}>Bag limits, size limits, and rules by province. Always verify with your provincial wildlife authority before fishing.</div>
      </div>

      {/* Province selector */}
      <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:18}}>
        {provCodes.map(code=>(
          <button key={code} onClick={()=>setProv(code)}
            style={{background:prov===code?T.accent:T.card,color:prov===code?"#000":T.muted,
              border:`1px solid ${prov===code?T.accent:T.border}`,borderRadius:8,
              padding:"5px 12px",fontSize:12,fontWeight:prov===code?800:500,cursor:"pointer"}}>
            {code}{code===userProvince?" 🏠":""}
          </button>
        ))}
      </div>

      {/* Province name + licence types */}
      <div style={{background:T.card,borderRadius:14,padding:"14px 16px",marginBottom:14,border:`1px solid ${T.border}`}}>
        <div style={{color:T.text,fontWeight:800,fontSize:17,marginBottom:6}}>{bl.name}</div>
        <div style={{color:T.muted,fontSize:12,marginBottom:8}}>
          <span style={{fontWeight:700,color:T.dim}}>Licence Types: </span>
          {bl.licenseTypes.join(" · ")}
        </div>
        {/* Tabs */}
        <div style={{display:"flex",gap:6}}>
          {[["bag","🎣 Bag Limits"],["size","📏 Size Limits"],["notes","📝 Notes"]].map(([id,label])=>(
            <button key={id} onClick={()=>setTab(id)}
              style={{background:tab===id?T.accent+"22":"transparent",color:tab===id?T.accent:T.muted,
                border:`1px solid ${tab===id?T.accent:T.border}`,borderRadius:7,
                padding:"5px 12px",fontSize:11,fontWeight:tab===id?700:400,cursor:"pointer"}}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Bag limits table */}
      {tab==="bag"&&(
        <div style={{background:T.card,borderRadius:14,overflow:"hidden",border:`1px solid ${T.border}`,marginBottom:14}}>
          <div style={{display:"grid",gridTemplateColumns:"1.4fr 1fr 1fr",background:T.bg,padding:"10px 16px",gap:8}}>
            <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase"}}>Species</div>
            <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase"}}>Sport</div>
            <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase"}}>Conservation</div>
          </div>
          {bl.limits.map((row,i)=>{
            const isCR=row.sport.includes("Release");
            const isNoLimit=row.sport==="No limit";
            return(
              <div key={i} style={{display:"grid",gridTemplateColumns:"1.4fr 1fr 1fr",padding:"11px 16px",gap:8,
                background:i%2===0?T.card:"rgba(255,255,255,.02)",borderTop:`1px solid ${T.border}`}}>
                <div style={{color:T.text,fontWeight:600,fontSize:13}}>{row.species}</div>
                <div style={{color:isCR?"#ff6b6b":isNoLimit?T.accentD:T.text,fontWeight:isCR||isNoLimit?700:400,fontSize:12}}>{row.sport}</div>
                <div style={{color:isCR?"#ff6b6b":T.muted,fontWeight:isCR?700:400,fontSize:12}}>{row.conservation}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Size limits table */}
      {tab==="size"&&(
        <div style={{background:T.card,borderRadius:14,overflow:"hidden",border:`1px solid ${T.border}`,marginBottom:14}}>
          <div style={{display:"grid",gridTemplateColumns:"1.4fr 1fr 1fr",background:T.bg,padding:"10px 16px",gap:8}}>
            <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase"}}>Species</div>
            <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase"}}>Min Size (cm)</div>
            <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase"}}>Min Size (in)</div>
          </div>
          {Object.entries(SPECIES).map(([name,info],i)=>{
            const sz=info.legalSize?.[prov]||0;
            if(sz===0) return null;
            return(
              <div key={name} style={{display:"grid",gridTemplateColumns:"1.4fr 1fr 1fr",padding:"11px 16px",gap:8,
                background:i%2===0?T.card:"rgba(255,255,255,.02)",borderTop:`1px solid ${T.border}`}}>
                <div style={{color:T.text,fontWeight:600,fontSize:13}}>{name}</div>
                <div style={{color:T.accentC,fontWeight:600,fontSize:13}}>{sz} cm</div>
                <div style={{color:T.muted,fontSize:13}}>{(sz/2.54).toFixed(1)}"</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notes */}
      {tab==="notes"&&(
        <div style={{background:T.card,borderRadius:14,padding:"16px",border:`1px solid ${T.border}`,marginBottom:14}}>
          <div style={{color:T.text,fontSize:14,lineHeight:1.8,marginBottom:14}}>{bl.notes}</div>
          <a href={bl.url} target="_blank" rel="noreferrer"
            style={{display:"inline-block",background:T.accent,color:"#000",padding:"10px 20px",
              borderRadius:10,fontWeight:700,fontSize:13,textDecoration:"none"}}>
            🔗 Official {bl.name} Regulations →
          </a>
        </div>
      )}

      <div style={{color:T.dim,fontSize:11,lineHeight:1.7,padding:"10px 0"}}>
        ⚠️ Regulations change annually. Always confirm current rules at your provincial wildlife authority website before fishing. Special zones and waterbodies may have different rules.
      </div>
    </div>
  );
}

function SpeciesEncyclopedia({species,province}){
  const[selected,setSelected]=useState(null);
  const sp=selected?SPECIES[selected]:null;
  const pCode=province||"MB";

  return(
    <div>
      <div style={{color:T.text,fontSize:18,fontWeight:700,marginBottom:6}}>📖 Fish Encyclopedia</div>
      <div style={{color:T.muted,fontSize:12,marginBottom:18}}>Detailed info on every Canadian freshwater species — legal sizes, spawn times, best baits, habitat and more.</div>
      {!selected?(
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:10}}>
          {Object.entries(SPECIES).map(([name,info])=>(
            <div key={name} onClick={()=>setSelected(name)} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="none"}
              style={{background:T.card,border:`1px solid ${info.rare?T.accentE:T.border}`,borderRadius:14,padding:"14px 10px",textAlign:"center",cursor:"pointer",transition:"all .2s",position:"relative"}}>
              {info.rare&&<div style={{position:"absolute",top:4,right:4,background:T.accentE,color:"#000",fontSize:8,fontWeight:700,padding:"1px 5px",borderRadius:6}}>RARE</div>}
              <div style={{display:"flex",justifyContent:"center",marginBottom:6}}><FishSVG species={name} size={60}/></div>
              <div style={{color:info.color||T.accent,fontWeight:700,fontSize:12}}>{name}</div>
              <div style={{color:T.dim,fontSize:9,marginTop:2}}>Trophy: {info.minWeightTrophy}+ lbs</div>
            </div>
          ))}
        </div>
      ):(
        <div>
          <button onClick={()=>setSelected(null)} style={{background:T.card,border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"6px 14px",cursor:"pointer",fontSize:12,marginBottom:18}}>← Back to All Species</button>
          <div style={{display:"grid",gridTemplateColumns:"280px 1fr",gap:20}}>
            {/* Left panel */}
            <div>
              <Card glow={sp.color} style={{textAlign:"center",marginBottom:14}}>
                <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><FishSVG species={selected} size={120}/></div>
                <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:18,marginBottom:4}}>{selected}</div>
                {sp.rare&&<Pill color={T.accentE} small>RARE SPECIES</Pill>}
                <div style={{color:T.muted,fontSize:12,marginTop:8}}>{sp.description}</div>
              </Card>
              <Card style={{marginBottom:14}}>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🏆 Trophy Thresholds</div>
                <SRow label="Trophy Weight" value={`${sp.minWeightTrophy}+ lbs`} color={T.accentC}/>
                <SRow label="Trophy Length" value={`${sp.minTrophy}"+`} color={T.accentC}/>
                <SRow label="Max Recorded" value={`${sp.maxWeight} lbs · ${sp.maxLength}"`}/>
              </Card>
              <Card>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>⚖️ Legal Keeping Size ({pCode})</div>
                <div style={{color:sp.legalSize?.[pCode]===0?T.danger:T.accentD,fontWeight:700,fontSize:20,marginBottom:4}}>
                  {sp.legalSize?.[pCode]===0?"PROTECTED – C&R ONLY":sp.legalSize?.[pCode]?`${sp.legalSize[pCode]} cm minimum`:"Check local regs"}
                </div>
                <div style={{color:T.dim,fontSize:10}}>*Always verify with provincial regulations before keeping fish. Regulations change frequently.</div>
              </Card>
            </div>
            {/* Right panel */}
            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              <Card>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🗓️ Spawn Timing</div>
                <div style={{color:T.accentC,fontSize:14,fontWeight:600}}>{sp.spawn}</div>
              </Card>
              <Card>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🌊 Habitat</div>
                <div style={{color:T.muted,fontSize:13,lineHeight:1.6}}>{sp.habitat}</div>
              </Card>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                <Card>
                  <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🎣 Best Baits</div>
                  {sp.bestBaits.map(b=><div key={b} style={{color:T.muted,fontSize:12,padding:"4px 0",borderBottom:`1px solid ${T.border}`}}>• {b}</div>)}
                </Card>
                <Card>
                  <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🪝 Best Lures</div>
                  {sp.bestLures.map(l=><div key={l} style={{color:T.muted,fontSize:12,padding:"4px 0",borderBottom:`1px solid ${T.border}`}}>• {l}</div>)}
                </Card>
              </div>
              <Card>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>⏰ Best Time to Fish</div>
                <div style={{color:T.accentD,fontSize:13}}>{sp.bestTime}</div>
              </Card>
              <Card>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🍽️ Diet</div>
                <div style={{color:T.muted,fontSize:13,lineHeight:1.6}}>{sp.diet}</div>
              </Card>
              <Card>
                <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>💡 Fun Facts</div>
                {sp.funFacts.map((f,i)=><div key={i} style={{color:T.muted,fontSize:12,padding:"5px 0",borderBottom:`1px solid ${T.border}`,display:"flex",gap:8}}><span style={{color:T.accent}}>→</span>{f}</div>)}
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SpeciesCatalog({catches}){
  const[selected,setSelected]=useState(null);
  const bySpecies={};
  catches.forEach(c=>{if(!bySpecies[c.species])bySpecies[c.species]=[];bySpecies[c.species].push(c);});

  return(
    <div>
      <div style={{color:T.text,fontSize:18,fontWeight:700,marginBottom:6}}>🐟 My Species</div>
      <div style={{color:T.muted,fontSize:12,marginBottom:18}}>{Object.keys(bySpecies).length} of {Object.keys(SPECIES).length} species unlocked</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:10,marginBottom:20}}>
        {Object.keys(SPECIES).map(sp=>{
          const info=SPECIES[sp];
          const unlocked=!!bySpecies[sp];
          const arr=bySpecies[sp]||[];
          const best=arr.length?arr.reduce((a,c)=>c.weight>a.weight?c:a):null;
          return(
            <div key={sp} onClick={()=>unlocked&&setSelected(selected===sp?null:sp)}
              onMouseEnter={e=>unlocked&&(e.currentTarget.style.transform="translateY(-2px)")}
              onMouseLeave={e=>unlocked&&(e.currentTarget.style.transform="none")}
              style={{background:unlocked?T.card:T.bg,border:`1px solid ${unlocked?info.color+"60":T.border}`,borderRadius:14,padding:"12px 8px",textAlign:"center",cursor:unlocked?"pointer":"default",opacity:unlocked?1:.45,transition:"all .2s",position:"relative",boxShadow:unlocked&&isTrophy(best||{})?glowBox(info.color||T.accentC,.2):"none"}}>
              {info.rare&&unlocked&&<div style={{position:"absolute",top:3,right:3,background:T.accentE,color:"#000",fontSize:7,fontWeight:700,padding:"1px 4px",borderRadius:4}}>RARE</div>}
              <div style={{display:"flex",justifyContent:"center",marginBottom:4,filter:unlocked?"none":"grayscale(1)"}}><FishSVG species={sp} size={56}/></div>
              <div style={{color:unlocked?info.color:"#445",fontWeight:700,fontSize:10}}>{sp}</div>
              {unlocked?<><div style={{color:T.text,fontSize:13,fontWeight:700}}>{best.weight} lbs</div><div style={{color:T.dim,fontSize:10}}>{arr.length} catches</div></>:<div style={{color:T.dim,fontSize:10}}>🔒 Locked</div>}
            </div>
          );
        })}
      </div>
      {selected&&bySpecies[selected]&&(()=>{
        const arr=[...bySpecies[selected]].sort((a,b)=>a.weight-b.weight);
        const info=SPECIES[selected]||{};
        const best=arr[arr.length-1];
        const avg=(arr.reduce((a,c)=>a+c.weight,0)/arr.length).toFixed(1);
        const baitMap={};arr.forEach(c=>{if(c.bait)baitMap[c.bait]=(baitMap[c.bait]||0)+1;});
        const topBait=Object.entries(baitMap).sort((a,b)=>b[1]-a[1])[0];
        return(
          <Card glow={info.color} style={{marginBottom:20}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16}}>
              <div style={{display:"flex",gap:14,alignItems:"center"}}>
                <FishSVG species={selected} size={90}/>
                <div>
                  <div style={{color:info.color||T.accent,fontSize:20,fontWeight:700}}>{selected}</div>
                  {info.rare&&<Pill color={T.accentE} small>RARE SPECIES</Pill>}
                  <div style={{color:T.muted,fontSize:12,marginTop:4}}>{arr.length} catches · Trophy: {info.minWeightTrophy} lbs</div>
                </div>
              </div>
              <button onClick={()=>setSelected(null)} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"5px 12px",cursor:"pointer",fontSize:12}}>✕</button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:14}}>
              {[["🏆 PB",`${best.weight} lbs`],["📏 Longest",`${Math.max(...arr.map(c=>c.length))}"`],["⚖️ Avg",`${avg} lbs`],["🎣 Top Bait",topBait?topBait[0]:"—"]].map(([k,v])=>(
                <div key={k} style={{background:T.bg,borderRadius:10,padding:"10px 12px"}}><div style={{color:T.muted,fontSize:9,marginBottom:3}}>{k}</div><div style={{color:T.text,fontSize:13,fontWeight:700}}>{v}</div></div>
              ))}
            </div>
            <div style={{position:"relative",height:36,background:T.bg,borderRadius:8,overflow:"hidden",marginBottom:12}}>
              {arr.map((c,i)=>{const pct=arr.length>1?(i/(arr.length-1))*100:50;const isBest=i===arr.length-1;return <div key={c.id} title={`${c.weight} lbs`} style={{position:"absolute",left:`${pct}%`,top:"50%",transform:"translate(-50%,-50%)",width:isBest?12:7,height:isBest?12:7,borderRadius:"50%",background:isBest?info.color:info.color+"80",border:isBest?`2px solid ${info.color}`:"none",cursor:"pointer",boxShadow:isBest?glowBox(info.color,.5):"none"}}/>;})}
              <div style={{position:"absolute",left:8,top:"50%",transform:"translateY(-50%)",color:T.dim,fontSize:10}}>{arr[0].weight} lbs</div>
              <div style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",color:info.color||T.accent,fontSize:9,fontWeight:700}}>{best.weight} lbs PB</div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
              {arr.map((c,i)=>{const isBest=i===arr.length-1;return(
                <div key={c.id} style={{background:isBest?`${info.color}18`:T.bg,border:`1px solid ${isBest?info.color:isTrophy(c)?info.color+"40":T.border}`,borderRadius:8,padding:"8px 9px",display:"flex",alignItems:"center",gap:8}}>
                  <div style={{width:26,height:26,borderRadius:"50%",background:`${info.color||T.accent}20`,display:"flex",alignItems:"center",justifyContent:"center",color:info.color||T.accent,fontWeight:700,fontSize:10,flexShrink:0}}>#{i+1}</div>
                  <div><div style={{color:isBest?info.color||T.accent:T.text,fontWeight:700,fontSize:12}}>{c.weight} lbs</div><div style={{color:T.dim,fontSize:10}}>{c.date}</div></div>
                  {isBest&&<div style={{marginLeft:"auto"}}>🏆</div>}
                </div>
              );})}
            </div>
          </Card>
        );
      })()}
    </div>
  );
}

function AnglerProfileModal({anglerUser, onClose, currentUser, onFollowChange}){
  if(!anglerUser) return null;
  const fc = DB.catches[anglerUser.id]||[];
  const score = calcScore(fc);
  const rank = getRank(score);
  const next = RANKS.find(r=>r.min>score);
  const pct = next ? Math.min(100,((score-rank.min)/(rank.max-rank.min))*100) : 100;
  const trophies = fc.filter(isTrophy);
  const bySpecies = {};
  fc.forEach(c=>{if(!bySpecies[c.species])bySpecies[c.species]=[];bySpecies[c.species].push(c);});
  const recent = [...fc].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
  const topLoc = Object.entries(fc.reduce((a,c)=>{a[c.location]=(a[c.location]||0)+1;return a;},{})).sort((a,b)=>b[1]-a[1])[0];
  const isMe = anglerUser.id === currentUser.id;
  const isFollowing = (currentUser.friends||[]).includes(anglerUser.id);
  const trips = DB.trips[anglerUser.id]||[];
  const earned = (anglerUser.achievements||[]).length;

  function toggleFollow(){
    const idx = DB.users.findIndex(u=>u.id===currentUser.id);
    if(isFollowing){
      DB.users[idx].friends = (DB.users[idx].friends||[]).filter(id=>id!==anglerUser.id);
    } else {
      DB.users[idx].friends = [...(DB.users[idx].friends||[]), anglerUser.id];
    }
    onFollowChange({...DB.users[idx]});
  }

  return(
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"#000d",zIndex:600,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(rank.color,.5),borderRadius:22,width:"100%",maxWidth:640,maxHeight:"90vh",overflowY:"auto",boxShadow:glowBox(rank.color,.3)}}>

        {/* ── Hero banner ── */}
        <div style={{background:`linear-gradient(135deg,#0a1520,#0d2a10)`,borderRadius:"22px 22px 0 0",padding:"24px 24px 20px",position:"relative",overflow:"hidden",borderBottom:`1px solid ${T.border}`}}>
          <button onClick={onClose} style={{position:"absolute",top:14,right:14,background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"4px 11px",cursor:"pointer",fontSize:13}}>✕</button>
          <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
            {/* Profile pic */}
            <div style={{position:"relative",flexShrink:0}}>
              {anglerUser.profilePic
                ? <img src={anglerUser.profilePic} alt="" style={{width:72,height:72,borderRadius:"50%",objectFit:"cover",border:`3px solid ${rank.color}`,boxShadow:glowBox(rank.color,.4)}}/>
                : <div style={{width:72,height:72,borderRadius:"50%",background:`rgba(${rgb(rank.color)},.15)`,border:`3px solid ${rank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,fontWeight:700,color:rank.color,boxShadow:glowBox(rank.color,.4)}}>{initials(anglerUser.username)}</div>
              }
            </div>
            {/* Avatar */}
            <div style={{flexShrink:0}}><AvatarSVG av={anglerUser.avatar||{}} size={72} showRod={true}/></div>
            {/* Info */}
            <div style={{flex:1,minWidth:180}}>
              <div style={{color:T.text,fontWeight:800,fontSize:20,marginBottom:2}}>{anglerUser.username}</div>
              <div style={{color:rank.color,fontSize:12,fontWeight:600,marginBottom:4}}>{rank.icon} {rank.name}</div>
              <div style={{color:T.muted,fontSize:12,marginBottom:4}}>📍 {anglerUser.location||"Canada"} {anglerUser.province?`· ${anglerUser.province}`:""}</div>
              {anglerUser.bio&&<div style={{color:T.muted,fontSize:13,fontStyle:"italic",lineHeight:1.5,marginBottom:8}}>"{anglerUser.bio}"</div>}
              <div style={{color:T.muted,fontSize:11}}>Member since {anglerUser.joined}</div>
            </div>
            {/* Follow button */}
            {!isMe&&(
              <button onClick={toggleFollow} style={{background:isFollowing?`rgba(${rgb(T.danger)},.1)`:`linear-gradient(135deg,${T.accent},#0099cc)`,color:isFollowing?T.danger:"#000",border:isFollowing?glowBorder(T.danger,.4):"none",borderRadius:10,padding:"9px 20px",fontWeight:700,fontSize:13,cursor:"pointer",flexShrink:0}}>
                {isFollowing?"✕ Unfollow":"+ Follow"}
              </button>
            )}
            {isMe&&<Pill color={T.accent}>That's you!</Pill>}
          </div>

          {/* Rank progress bar */}
          <div style={{marginTop:16}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
              <span style={{color:T.muted,fontSize:10}}>{score.toLocaleString()} pts</span>
              {next&&<span style={{color:T.muted,fontSize:10}}>{next.name} at {next.min.toLocaleString()} pts</span>}
            </div>
            <div style={{height:6,background:T.bg,borderRadius:3,overflow:"hidden"}}>
              <div style={{height:"100%",width:`${pct}%`,background:`linear-gradient(90deg,${rank.color},${next?.color||rank.color})`,borderRadius:3,boxShadow:`0 0 8px ${rank.color}80`}}/>
            </div>
            {next&&<div style={{color:T.muted,fontSize:10,marginTop:3}}>{(next.min-score).toLocaleString()} pts to {next.name}</div>}
          </div>
        </div>

        <div style={{padding:"18px 24px 24px"}}>
          {/* ── Key stats ── */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:10,marginBottom:18}}>
            {[
              {icon:"🎣",label:"Catches",    value:fc.length,         color:T.accent},
              {icon:"🐟",label:"Species",    value:Object.keys(bySpecies).length, color:T.accentD},
              {icon:"🏆",label:"Trophies",   value:trophies.length,   color:T.accentC},
              {icon:"🎖️",label:"Achievements",value:earned,           color:T.accentE},
              {icon:"📓",label:"Trip Reports",value:trips.length,     color:T.accentB},
            ].map(s=>(
              <div key={s.label} style={{background:T.bg,border:`1px solid ${s.color}30`,borderRadius:12,padding:"12px 8px",textAlign:"center"}}>
                <div style={{fontSize:20,marginBottom:4}}>{s.icon}</div>
                <div style={{color:s.color,fontWeight:700,fontSize:18}}>{s.value}</div>
                <div style={{color:T.muted,fontSize:10}}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* ── Extra stats row ── */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:18}}>
            <Card style={{padding:"12px 16px"}}>
              <div style={{color:T.text,fontWeight:600,fontSize:12,marginBottom:8}}>📊 Angler Stats</div>
              {[
                ["Total Weight", fc.length?fc.reduce((a,c)=>a+c.weight,0).toFixed(1)+" lbs":"—"],
                ["Biggest Fish", fc.length?Math.max(...fc.map(c=>c.weight))+" lbs":"—"],
                ["Longest Fish", fc.length?Math.max(...fc.map(c=>c.length))+'"':"—"],
                ["Avg Weight",   fc.length?(fc.reduce((a,c)=>a+c.weight,0)/fc.length).toFixed(1)+" lbs":"—"],
                ["Top Location", topLoc?topLoc[0]:"—"],
                ["Provinces Fished", new Set(fc.map(c=>c.province).filter(Boolean)).size],
              ].map(([k,v])=><SRow key={k} label={k} value={String(v)}/>)}
            </Card>
            <Card style={{padding:"12px 16px"}}>
              <div style={{color:T.text,fontWeight:600,fontSize:12,marginBottom:8}}>🐟 Top Species</div>
              {Object.entries(bySpecies).sort((a,b)=>b[1].length-a[1].length).slice(0,6).map(([sp,arr])=>{
                const info=SPECIES[sp]||{};
                const pb=Math.max(...arr.map(c=>c.weight));
                return(
                  <div key={sp} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 0",borderBottom:`1px solid ${T.border}`}}>
                    <FishSVG species={sp} size={28}/>
                    <div style={{flex:1}}>
                      <div style={{color:info.color||T.accent,fontSize:11,fontWeight:600}}>{sp}</div>
                      <div style={{color:T.muted,fontSize:9}}>{arr.length} catches · PB: {pb} lbs</div>
                    </div>
                    {arr.some(isTrophy)&&<span style={{color:T.accentC,fontSize:11}}>🏆</span>}
                  </div>
                );
              })}
            </Card>
          </div>

          {/* ── Recent catches ── */}
          {recent.length>0&&(
            <div style={{marginBottom:18}}>
              <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🎣 Recent Catches</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:8}}>
                {recent.map(c=>{
                  const sp=SPECIES[c.species]||{};
                  return(
                    <div key={c.id} style={{background:T.bg,border:`1px solid ${isTrophy(c)?sp.color||T.accentC:T.border}`,borderRadius:10,padding:"10px 12px",display:"flex",gap:10,alignItems:"center"}}>
                      {c.photo?<img src={c.photo} alt="" style={{width:44,height:34,objectFit:"cover",borderRadius:6,flexShrink:0}}/>:<FishSVG species={c.species} size={44}/>}
                      <div style={{flex:1,overflow:"hidden"}}>
                        <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:12,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.species} {isTrophy(c)?"🏆":""}</div>
                        <div style={{color:T.muted,fontSize:11}}>{c.weight} lbs · {c.length}"</div>
                        <div style={{color:T.muted,fontSize:10}}>{c.location} · {c.date}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Trophy wall ── */}
          {trophies.length>0&&(
            <div>
              <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:10}}>🏆 Trophy Wall ({trophies.length})</div>
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                {trophies.slice(0,8).map(c=>{
                  const sp=SPECIES[c.species]||{};
                  return(
                    <div key={c.id} style={{background:`rgba(${rgb(sp.color||T.accentC)},.1)`,border:`1px solid ${sp.color||T.accentC}40`,borderRadius:10,padding:"8px 12px",textAlign:"center",minWidth:90}}>
                      <FishSVG species={c.species} size={46}/>
                      <div style={{color:sp.color||T.accentC,fontSize:10,fontWeight:700,marginTop:4}}>{c.species}</div>
                      <div style={{color:T.text,fontSize:12,fontWeight:700}}>{c.weight} lbs</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const RANK_MOVEMENT = {
  "ai_bc5":  {delta:+2, isNew:false, hot:true},
  "ai_nt1":  {delta:+1, isNew:false, hot:true},
  "ai_on2":  {delta:-1, isNew:false, hot:false},
  "ai_sk2":  {delta:+3, isNew:false, hot:true},
  "ai_bc3":  {delta:-2, isNew:false, hot:false},
  "ai_mb2":  {delta:+1, isNew:false, hot:false},
  "ai_on6":  {delta:+2, isNew:false, hot:false},
  "ai_qc3":  {delta:-1, isNew:false, hot:false},
  "ai_nl3":  {delta:+4, isNew:false, hot:true},
  "ai_ab3":  {delta:-2, isNew:false, hot:false},
  "ai_yt1":  {delta:+1, isNew:false, hot:false},
  "ai_nu1":  {delta:+3, isNew:false, hot:false},
  "ai_pei1": {delta:0,  isNew:true,  hot:false},
  "ai_pei2": {delta:0,  isNew:true,  hot:false},
  "ai_ns3":  {delta:0,  isNew:true,  hot:false},
  "ai_nt4":  {delta:-3, isNew:false, hot:false},
  "ai_mb3":  {delta:+2, isNew:false, hot:false},
  "u1":      {delta:0,  isNew:false, hot:false},
  "u2":      {delta:+1, isNew:false, hot:false},
  "u3":      {delta:-1, isNew:false, hot:false},
};

function RankMovementBadge({uid}){
  const mv = RANK_MOVEMENT[uid];
  if(!mv) return null;
  if(mv.isNew) return(
    <span style={{background:"rgba(0,212,255,.15)",color:T.accent,border:"1px solid rgba(0,212,255,.35)",borderRadius:6,padding:"2px 6px",fontSize:9,fontWeight:800,letterSpacing:".06em",display:"inline-flex",alignItems:"center",gap:2}}>
      ✦ NEW
    </span>
  );
  if(mv.delta===0&&!mv.hot) return null;
  const up = mv.delta > 0;
  const down = mv.delta < 0;
  return(
    <span style={{display:"inline-flex",alignItems:"center",gap:3}}>
      {(up||down)&&<span style={{background:up?"rgba(6,255,165,.12)":"rgba(255,107,107,.12)",color:up?T.accentD:T.danger,border:`1px solid ${up?"rgba(6,255,165,.3)":"rgba(255,107,107,.3)"}`,borderRadius:6,padding:"2px 6px",fontSize:9,fontWeight:800,display:"inline-flex",alignItems:"center",gap:2,animation:"rankPulse 2s ease infinite"}}>
        {up?"↑":"↓"} {up?"+":""}{mv.delta}
      </span>}
      {mv.hot&&<span title="Hot streak!" style={{fontSize:11,animation:"rankFlame 1.2s ease infinite",display:"inline-block"}}>🔥</span>}
    </span>
  );
}

function LeaderboardPage({currentUser}){

  const[tab,setTab]=useState("overall");
  const[spFilter,setSpFilter]=useState(Object.keys(SPECIES)[0]);
  const[provFilter,setProvFilter]=useState("all");
  const[viewAngler,setViewAngler]=useState(null);
  const[currentUserState,setCurrentUserState]=useState(currentUser);
  const allUsers=DB.users;

  const userRows=allUsers.map(u=>{
    const c=DB.catches[u.id]||[];
    const score=calcScore(c);
    const rank=getRank(score);
    return{u,c,score,rank,trophies:c.filter(isTrophy).length,species:new Set(c.map(x=>x.species)).size};
  });

  const filteredRows=provFilter==="all"?userRows:userRows.filter(r=>(DB.catches[r.u.id]||[]).some(c=>c.province===provFilter)||r.u.province===provFilter);
  const overallBoard=[...filteredRows].sort((a,b)=>b.score-a.score);

  const spBoard=allUsers.map(u=>{
    const c=(DB.catches[u.id]||[]).filter(x=>x.species===spFilter);
    const best=c.reduce((a,x)=>x.weight>a?x.weight:a,0);
    return{u,best,count:c.length};
  }).filter(r=>r.count>0).sort((a,b)=>b.best-a.best);

  const myRank=overallBoard.findIndex(r=>r.u.id===currentUser.id)+1;
  const medals=["🥇","🥈","🥉"];
  const medalColors=["#FFD700","#C0C0C0","#CD7F32"];

  return(
    <div>
      <AnglerProfileModal anglerUser={viewAngler} onClose={()=>setViewAngler(null)} currentUser={currentUserState} onFollowChange={u=>{setCurrentUserState(u);const idx=DB.users.findIndex(x=>x.id===u.id);DB.users[idx]=u;}}/>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
        <div style={{color:T.text,fontSize:18,fontWeight:700}}>🏆 Leaderboards</div>
        {myRank>0&&<Pill color={T.accent}>Your rank: #{myRank}</Pill>}
      </div>

      {/* Province filter */}
      <div style={{marginBottom:16}}>
        <div style={{color:T.muted,fontSize:10,textTransform:"uppercase",letterSpacing:".08em",marginBottom:6}}>Filter by Province</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
          <button onClick={()=>setProvFilter("all")} style={{background:provFilter==="all"?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:provFilter==="all"?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:20,padding:"4px 12px",fontSize:11,cursor:"pointer",fontWeight:provFilter==="all"?700:400}}>🇨🇦 All Canada</button>
          {PROVINCES.map(p=><button key={p.code} onClick={()=>setProvFilter(p.code)} style={{background:provFilter===p.code?`linear-gradient(135deg,${T.accentB},#cc0066)`:T.card,color:provFilter===p.code?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:20,padding:"4px 12px",fontSize:11,cursor:"pointer",fontWeight:provFilter===p.code?700:400}}>{p.code}</button>)}
        </div>
      </div>

      <div style={{display:"flex",gap:8,marginBottom:18}}>
        {[["overall","🌐 Overall"],["species","🐟 By Species"]].map(([t,l])=>(
          <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:tab===t?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"9px 20px",fontSize:13,cursor:"pointer",fontWeight:tab===t?700:400,letterSpacing:".01em"}}>{l}</button>
        ))}
      </div>

      {tab==="overall"&&(
        <div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,marginBottom:20}}>
            {overallBoard.slice(0,3).map((r,i)=>{
              const isMe=r.u.id===currentUser.id;
              return(
                <Card key={r.u.id} glow={isMe?T.accent:medalColors[i]} style={{textAlign:"center",cursor:"pointer",transition:"transform .15s"}} onClick={()=>setViewAngler(r.u)} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-3px)"} onMouseLeave={e=>e.currentTarget.style.transform="none"}>
                  <div style={{fontSize:28,marginBottom:6}}>{medals[i]}</div>
                  <div style={{display:"flex",justifyContent:"center",marginBottom:8}}><AvatarSVG av={r.u.avatar||{}} size={60} showRod={false}/></div>
                  <div style={{color:isMe?T.accent:T.text,fontWeight:700,fontSize:14,marginBottom:2}}>{r.u.username}{isMe?" (You)":""}</div>
                  <div style={{marginBottom:4}}><RankMovementBadge uid={r.u.id}/></div>
                  <div style={{color:r.rank.color,fontSize:10,marginBottom:6}}>{r.rank.icon} {r.rank.name}</div>
                  <div style={{color:T.text,fontSize:18,fontWeight:700}}>{r.score.toLocaleString()}</div>
                  <div style={{color:T.muted,fontSize:10}}>pts · {r.trophies} trophies · {r.species} species</div>
                  <div style={{color:T.accent,fontSize:10,marginTop:6}}>👁 View Profile</div>
                </Card>
              );
            })}
          </div>
          <Card>
            <div style={{display:"grid",gridTemplateColumns:"44px 1fr 100px 90px 80px 130px",gap:0,background:T.bg,padding:"8px 14px",borderRadius:"10px 10px 0 0",borderBottom:`1px solid ${T.border}`}}>
              {[["#","left"],["Angler","left"],["Score","right"],["Trophies","center"],["Species","center"],["Rank","left"]].map(([h,a])=><div key={h} style={{color:T.dim,fontSize:11,fontWeight:700,letterSpacing:".07em",textTransform:"uppercase",textAlign:a}}>{h}</div>)}
            </div>
            {overallBoard.map((r,i)=>{
              const isMe=r.u.id===currentUser.id;
              return(
                <div key={r.u.id} onClick={()=>setViewAngler(r.u)} style={{display:"grid",gridTemplateColumns:"44px 1fr 100px 90px 80px 130px",gap:0,padding:"11px 14px",borderBottom:`1px solid ${T.border}`,background:isMe?`rgba(${rgb(T.accent)},.06)`:"transparent",cursor:"pointer",transition:"background .12s"}} onMouseEnter={e=>!isMe&&(e.currentTarget.style.background=`rgba(${rgb(T.accent)},.04)`)} onMouseLeave={e=>!isMe&&(e.currentTarget.style.background=isMe?`rgba(${rgb(T.accent)},.06)`:"transparent")}>
                  <div style={{color:i<3?medalColors[i]:T.muted,fontWeight:700,fontSize:13}}>#{i+1}</div>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <AvatarSVG av={r.u.avatar||{}} size={30} showRod={false}/>
                    <div>
                      <div style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}><span style={{color:isMe?T.accent:T.text,fontWeight:isMe?700:400,fontSize:12}}>{r.u.username}{isMe?" (You)":""}</span><RankMovementBadge uid={r.u.id}/></div><div style={{color:T.dim,fontSize:10}}>tap to view</div>
                      <div style={{color:T.dim,fontSize:10}}>{r.u.province||r.u.location}</div>
                    </div>
                  </div>
                  <div style={{color:T.text,fontWeight:700,fontSize:13,alignSelf:"center",textAlign:"right"}}>{r.score.toLocaleString()}</div>
                  <div style={{color:T.text,fontSize:12,alignSelf:"center",textAlign:"center"}}>{r.trophies}</div>
                  <div style={{color:T.text,fontSize:12,alignSelf:"center",textAlign:"center"}}>{r.species}</div>
                  <div style={{color:r.rank.color,fontSize:11,fontWeight:700,alignSelf:"center"}}>{r.rank.icon} {r.rank.name}</div>
                </div>
              );
            })}
          </Card>
        </div>
      )}

      {tab==="species"&&(
        <div>
          <div style={{marginBottom:14}}>
            <div style={{color:T.muted,fontSize:10,textTransform:"uppercase",letterSpacing:".08em",marginBottom:6}}>Select Species</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {Object.entries(SPECIES).map(([name,info])=>(
                <button key={name} onClick={()=>setSpFilter(name)} style={{background:spFilter===name?`rgba(${rgb(info.color||T.accent)},.15)`:T.card,border:`1px solid ${spFilter===name?info.color||T.accent:T.border}`,color:spFilter===name?info.color||T.accent:T.muted,borderRadius:20,padding:"4px 11px",fontSize:10,cursor:"pointer",fontWeight:spFilter===name?700:400}}>{name}</button>
              ))}
            </div>
          </div>
          {spBoard.length===0?(
            <div style={{textAlign:"center",padding:"40px 0",color:T.muted}}>No catches recorded for {spFilter} yet.</div>
          ):(
            <Card>
              <div style={{display:"flex",alignItems:"center",gap:14,padding:"12px 16px",borderBottom:`1px solid ${T.border}`,background:`${SPECIES[spFilter]?.color||T.accent}10`,borderRadius:"10px 10px 0 0"}}>
                <FishSVG species={spFilter} size={60}/>
                <div>
                  <div style={{color:SPECIES[spFilter]?.color||T.accent,fontWeight:700,fontSize:16}}>{spFilter}</div>
                  <div style={{color:T.muted,fontSize:11}}>Biggest fish wins · Trophy: {SPECIES[spFilter]?.minWeightTrophy} lbs · {spBoard.length} anglers</div>
                </div>
              </div>
              {spBoard.map((r,i)=>{
                const isMe=r.u.id===currentUser.id;
                const trophy=r.best>=(SPECIES[spFilter]?.minWeightTrophy||10);
                return(
                  <div key={r.u.id} onClick={()=>setViewAngler(r.u)} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 16px",borderBottom:`1px solid ${T.border}`,background:isMe?`rgba(${rgb(T.accent)},.06)`:"transparent",cursor:"pointer",transition:"background .12s"}} onMouseEnter={e=>e.currentTarget.style.background=`rgba(${rgb(T.accent)},.04)`} onMouseLeave={e=>e.currentTarget.style.background=isMe?`rgba(${rgb(T.accent)},.06)`:"transparent"}>
                    <div style={{color:i<3?medalColors[i]:T.muted,fontWeight:700,fontSize:15,width:30,textAlign:"center"}}>#{i+1}</div>
                    <AvatarSVG av={r.u.avatar||{}} size={34} showRod={false}/>
                    <div style={{flex:1}}>
                      <div style={{color:isMe?T.accent:T.text,fontWeight:isMe?700:400,fontSize:13}}>{r.u.username}{isMe?" (You)":""}</div>
                      <div style={{color:T.dim,fontSize:10}}>{r.count} catches · tap to view profile</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{color:T.text,fontWeight:700,fontSize:16}}>{r.best} lbs</div>
                      {trophy&&<Pill color={SPECIES[spFilter]?.color||T.accentC} small>🏆 Trophy</Pill>}
                    </div>
                  </div>
                );
              })}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function RanksPage({catches}){
  const score=calcScore(catches);
  const rank=getRank(score);
  const next=RANKS.find(r=>r.min>score);
  const pct=next?Math.min(100,((score-rank.min)/(rank.max-rank.min))*100):100;

  return(
    <div>
      <div style={{color:T.text,fontSize:18,fontWeight:700,marginBottom:18}}>🏅 Rank Progression</div>
      {/* Current rank hero */}
      <Card glow={rank.color} style={{textAlign:"center",marginBottom:20,padding:"28px"}}>
        <div style={{fontSize:56,marginBottom:8}}>{rank.icon}</div>
        <div style={{color:rank.color,fontSize:28,fontWeight:700,letterSpacing:".02em",marginBottom:4}}>{rank.name}</div>
        <div style={{color:T.text,fontSize:16,marginBottom:16}}>{score.toLocaleString()} Angler Points</div>
        {next&&<>
          <div style={{color:T.muted,fontSize:13,marginBottom:10}}>Progress to <span style={{color:next.color,fontWeight:700}}>{next.name}</span></div>
          <div style={{height:12,background:T.bg,borderRadius:6,overflow:"hidden",maxWidth:400,margin:"0 auto",marginBottom:8}}>
            <div style={{height:"100%",width:`${pct}%`,background:`linear-gradient(90deg,${rank.color},${next.color})`,borderRadius:6,boxShadow:`0 0 10px ${rank.color}`}}/>
          </div>
          <div style={{color:T.muted,fontSize:12}}>{(next.min-score).toLocaleString()} pts remaining</div>
        </>}
        {!next&&<div style={{color:T.accentC,fontSize:14,fontWeight:700}}>🎉 Maximum rank achieved!</div>}
      </Card>

      {/* All ranks */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
        {RANKS.map(r=>{
          const achieved=score>=r.min;
          const isCurrent=r.name===rank.name;
          const rankScore=r;
          const needMore=r.min-score;
          return(
            <Card key={r.name} glow={isCurrent?r.color:null} style={{opacity:achieved?1:.55,position:"relative"}}>
              {isCurrent&&<div style={{position:"absolute",top:10,right:10,background:`rgba(${rgb(r.color)},.2)`,color:r.color,fontSize:9,fontWeight:700,padding:"2px 8px",borderRadius:8}}>CURRENT</div>}
              {achieved&&!isCurrent&&<div style={{position:"absolute",top:10,right:10,color:T.accentD,fontSize:14}}>✓</div>}
              <div style={{fontSize:36,marginBottom:8}}>{r.icon}</div>
              <div style={{color:r.color,fontWeight:700,fontSize:16,marginBottom:4}}>{r.name}</div>
              <div style={{color:T.muted,fontSize:12,marginBottom:8}}>{r.min.toLocaleString()} – {r.max===Infinity?"∞":r.max.toLocaleString()} pts</div>
              {isCurrent&&next&&(
                <div style={{height:5,background:T.bg,borderRadius:3,overflow:"hidden",marginBottom:6}}>
                  <div style={{height:"100%",width:`${pct}%`,background:r.color,borderRadius:3}}/>
                </div>
              )}
              <div style={{color:T.muted,fontSize:11}}>
                {achieved?`Achieved ✓`:needMore>0?`Need ${needMore.toLocaleString()} more pts`:"Locked"}
              </div>
              {r.coinsOnUnlock>0&&<div style={{marginTop:6}}><Pill color={T.accentC} small>+🪙{r.coinsOnUnlock} on unlock</Pill></div>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Dashboard({user,catches,onNav,toast}){
  const score=calcScore(catches);
  const rank=getRank(score);
  const totalWeight=catches.reduce((a,c)=>a+c.weight,0);
  const trophies=catches.filter(isTrophy);
  const recent=[...catches].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  const bySpecies={};
  catches.forEach(c=>{if(!bySpecies[c.species])bySpecies[c.species]=[];bySpecies[c.species].push(c);});

  return(
    <div>
      {toast&&<div style={{background:`rgba(${rgb(T.accentD)},.08)`,border:glowBorder(T.accentD,.3),borderRadius:10,padding:"10px 16px",color:T.accentD,fontWeight:600,fontSize:13,marginBottom:16}}>🎉 {toast}</div>}
      {/* Banner */}
      <Card style={{marginBottom:18,padding:"22px 24px",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:16,position:"relative",overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"center",gap:16}}>
          <AvatarSVG av={user.avatar||{}} size={100}/>
          <div>
            <div style={{color:T.accent,fontSize:11,letterSpacing:".08em",textTransform:"uppercase",marginBottom:2}}>Angler Profile</div>
            <div style={{color:T.text,fontSize:24,fontWeight:800,letterSpacing:"-.01em"}}>{user.username}</div>
            <div style={{color:T.muted,fontSize:13,marginTop:3}}>{user.location} · Since {user.joined}</div>
            <div style={{display:"flex",gap:8,marginTop:8,flexWrap:"wrap"}}>
              <Coin n={user.coins}/>
              <Pill color={T.accentB}>🔥 {user.loginStreak||0}-day streak</Pill>
              <Pill color={T.accentE}>🎖️ {(user.achievements||[]).length}/{ACHIEVEMENTS.length}</Pill>
            </div>
          </div>
        </div>
        <RankBadge score={score} large/>
      </Card>

      {/* Stat cards */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:18}}>
        {[
          {icon:"🎣",label:"Catches",value:catches.length,color:T.accent},
          {icon:"🐟",label:"Species",value:`${Object.keys(bySpecies).length}/${Object.keys(SPECIES).length}`,color:T.accentD},
          {icon:"⚖️",label:"Total Weight",value:`${totalWeight.toFixed(0)} lbs`,color:T.accentC},
          {icon:"🏆",label:"Trophies",value:trophies.length,color:T.accentB},
        ].map(s=>(
          <Card key={s.label} glow={s.color}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div><div style={{color:T.muted,fontSize:11,marginBottom:3}}>{s.label}</div><div style={{color:T.text,fontSize:22,fontWeight:800}}>{s.value}</div></div>
              <div style={{width:36,height:36,borderRadius:10,background:`rgba(${rgb(s.color)},.15)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>{s.icon}</div>
            </div>
          </Card>
        ))}
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
        <Card>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <div style={{color:T.text,fontWeight:600,fontSize:13}}>Recent Catches</div>
            <button onClick={()=>onNav("log")} style={{background:"transparent",border:"none",color:T.accent,fontSize:11,cursor:"pointer"}}>View All →</button>
          </div>
          {catches.length===0?<div style={{color:T.muted,fontSize:12,textAlign:"center",padding:"16px 0"}}>No catches yet. Log your first! 🎣</div>:(
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {recent.map(c=>{const sp=SPECIES[c.species]||{};return(
                <div key={c.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 10px",background:T.bg,borderRadius:10,border:`1px solid ${T.border}`}}>
                  {c.photo?<img src={c.photo} alt="" style={{width:36,height:30,objectFit:"cover",borderRadius:6,flexShrink:0}}/>:<FishSVG species={c.species} size={36}/>}
                  <div style={{flex:1}}><div style={{color:sp.color||T.accent,fontSize:12,fontWeight:600}}>{c.species}</div><div style={{color:T.dim,fontSize:10}}>{c.location}</div></div>
                  <div style={{textAlign:"right"}}><div style={{color:T.text,fontSize:12,fontWeight:600}}>{c.weight} lbs</div><div style={{color:T.dim,fontSize:10}}>{c.date.slice(5)}</div></div>
                </div>
              );})}
            </div>
          )}
        </Card>
        <Card>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <div style={{color:T.text,fontWeight:600,fontSize:13}}>Species Caught</div>
            <button onClick={()=>onNav("species")} style={{background:"transparent",border:"none",color:T.accent,fontSize:11,cursor:"pointer"}}>View All →</button>
          </div>
          {Object.keys(bySpecies).length===0?<div style={{color:T.muted,fontSize:12,textAlign:"center",padding:"16px 0"}}>Catch different species to see breakdown!</div>:(
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {Object.entries(bySpecies).sort((a,b)=>b[1].length-a[1].length).slice(0,7).map(([sp,arr])=>{
                const info=SPECIES[sp]||{};
                const pct=Math.round((arr.length/catches.length)*100);
                return(
                  <div key={sp}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span style={{color:info.color||T.accent,fontSize:11,fontWeight:600}}>{sp}</span>
                      <span style={{color:T.muted,fontSize:10}}>{arr.length} · {pct}%</span>
                    </div>
                    <div style={{height:4,background:T.border,borderRadius:2}}>
                      <div style={{height:"100%",width:`${pct}%`,background:`linear-gradient(90deg,${info.color||T.accent},${info.color||T.accent}88)`,borderRadius:2,boxShadow:`0 0 5px ${info.color||T.accent}50`}}/>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function MasterAnglerPage({user,catches}){
  const score=calcScore(catches);
  const rank=getRank(score);
  const trophies=catches.filter(isTrophy);
  const earnedIds=user.achievements||[];
  const earned=ACHIEVEMENTS.filter(a=>earnedIds.includes(a.id));
  const unearned=ACHIEVEMENTS.filter(a=>!earnedIds.includes(a.id));
  const cats=[...new Set(ACHIEVEMENTS.map(a=>a.cat))];

  return(
    <div>
      <Card glow={rank.color} style={{textAlign:"center",marginBottom:20,padding:28}}>
        <div style={{fontSize:48,marginBottom:6}}>{rank.icon}</div>
        <div style={{color:rank.color,fontSize:26,fontWeight:700,marginBottom:4}}>{rank.name}</div>
        <div style={{color:T.text,fontSize:14,marginBottom:20}}>{score.toLocaleString()} Angler Points</div>
        <RankBadge score={score} large/>
      </Card>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20}}>
        <Card>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>📊 Stats</div>
          {[["Total Catches",catches.length],["Trophy Fish",trophies.length],["Species Caught",new Set(catches.map(c=>c.species)).size+" / "+Object.keys(SPECIES).length],["Total Weight",catches.reduce((a,c)=>a+c.weight,0).toFixed(1)+" lbs"],["Biggest Fish",catches.length?Math.max(...catches.map(c=>c.weight))+" lbs":"—"],["Provinces Fished",new Set(catches.map(c=>c.province).filter(Boolean)).size],["Login Streak","🔥 "+(user.loginStreak||0)+" days"],["Achievements",earned.length+" / "+ACHIEVEMENTS.length],["Coins",fmtCoins(user.coins)+" 🪙"]].map(([k,v])=><SRow key={k} label={k} value={String(v)}/>)}
        </Card>
        <Card>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>🏆 Trophy Wall</div>
          {trophies.length===0?<div style={{color:T.muted,fontSize:12,textAlign:"center",padding:20}}>No trophies yet!</div>:(
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {trophies.slice(0,6).map(c=>{const sp=SPECIES[c.species]||{};return(
                <div key={c.id} style={{display:"flex",alignItems:"center",gap:8,background:`${sp.color||T.accentC}10`,border:`1px solid ${sp.color||T.accentC}30`,borderRadius:10,padding:"8px 10px"}}>
                  {c.photo?<img src={c.photo} alt="" style={{width:36,height:30,objectFit:"cover",borderRadius:6,flexShrink:0}}/>:<FishSVG species={c.species} size={36}/>}
                  <div style={{flex:1}}><div style={{color:sp.color||T.accentC,fontWeight:700,fontSize:11}}>{c.species}</div><div style={{color:T.dim,fontSize:10}}>{c.location} · {c.date}</div></div>
                  <div style={{textAlign:"right"}}><div style={{color:T.text,fontWeight:700,fontSize:13}}>{c.weight} lbs</div><div style={{color:T.dim,fontSize:10}}>{c.length}"</div></div>
                </div>
              );})}
            </div>
          )}
        </Card>
      </div>
      <Card>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <div style={{color:T.text,fontWeight:600,fontSize:14}}>🎖️ Achievements — {earned.length}/{ACHIEVEMENTS.length}</div>
        </div>
        {cats.map(cat=>{
          const catE=earned.filter(a=>a.cat===cat);
          const catU=unearned.filter(a=>a.cat===cat);
          if(catE.length+catU.length===0)return null;
          return(
            <div key={cat} style={{marginBottom:18}}>
              <div style={{color:T.muted,fontSize:10,fontWeight:700,letterSpacing:".1em",textTransform:"uppercase",marginBottom:8}}>{cat} ({catE.length}/{catE.length+catU.length})</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:8}}>
                {[...catE,...catU].map(b=>{
                  const done=earnedIds.includes(b.id);
                  return(
                    <div key={b.id} title={b.desc} style={{background:done?"linear-gradient(135deg,#1c2333,#212a3e)":T.bg,border:`1px solid ${done?T.accentC+"50":T.border}`,borderRadius:10,padding:"10px 6px",textAlign:"center",opacity:done?1:.4}}>
                      <div style={{fontSize:22,marginBottom:3,filter:done?"none":"grayscale(1)"}}>{b.icon}</div>
                      <div style={{color:done?T.accentC:T.dim,fontWeight:700,fontSize:9,marginBottom:1}}>{b.name}</div>
                      <div style={{color:T.dim,fontSize:8}}>{b.desc}</div>
                      <div style={{color:done?T.accentC:T.dim,fontSize:9,marginTop:3}}>🪙{b.coins}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}



// ─── Province Banner System ───────────────────────────────────────────────────
const PROVINCE_BANNER_META = {
  AB:  {name:"Alberta",               price:150},
  BC:  {name:"British Columbia",      price:150},
  MB:  {name:"Manitoba",              price:150},
  NB:  {name:"New Brunswick",         price:150},
  NL:  {name:"Newfoundland",          price:150},
  NT:  {name:"Northwest Territories", price:150},
  NS:  {name:"Nova Scotia",           price:150},
  NU:  {name:"Nunavut",               price:150},
  ON:  {name:"Ontario",               price:150},
  PEI: {name:"Prince Edward Island",  price:150},
  QC:  {name:"Québec",                price:150},
  SK:  {name:"Saskatchewan",          price:150},
  YT:  {name:"Yukon",                 price:150},
};

// Province colour palettes used as fallback until images load from storage
const PROV_COLORS = {
  AB:["#003087","#c8102e"],  BC:["#003087","#56a0d3"],  MB:["#d00000","#154734"],
  NB:["#1a2f5a","#c8a020"],  NL:["#1a2f5a","#c8102e"],  NT:["#003087","#c8a020"],
  NS:["#003087","#c8102e"],  NU:["#c8102e","#1a2f5a"],  ON:["#1a4a1a","#c8102e"],
  PEI:["#1a4a1a","#c8102e"], QC:["#003087","#1a1a6a"],  SK:["#1a4a1a","#c8a020"],
  YT:["#003087","#1a4a1a"],
};



function ProvinceBannerImg({code, height=180, style:s}){
  const[c1,c2]=PROV_COLORS[code]||["#0d1117","#1c2333"];
  const meta=PROVINCE_BANNER_META[code]||{};
  return(
    <div style={{width:"100%",height:height,borderRadius:"inherit",overflow:"hidden",
      background:`linear-gradient(135deg,${c1},${c2})`,
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,...(s||{})}}>
      <div style={{fontSize:Math.max(12,height*.16),lineHeight:1}}>🍁</div>
      <div style={{color:"#fff",fontSize:Math.max(8,height*.07),fontWeight:800,opacity:.9,textAlign:"center",padding:"0 8px",letterSpacing:".04em"}}>{meta.name||code}</div>
    </div>
  );
}

const PROFILE_BANNERS = [
  {id:"banner_default",     name:"Starter Waters",             desc:"Your default banner.",                                    unlockDesc:"Default — always owned",                              unlockCondition:()=>true, default:true},
  {id:"banner_northern",    name:"Northern Lights",            desc:"Aurora borealis over a northern lake.",                   unlockDesc:"Fish in 2 northern provinces (YT, NT, NU)",           unlockCondition:(c,u)=>new Set(c.map(x=>x.province).filter(p=>["YT","NT","NU"].includes(p))).size>=2||(u.achievements||[]).includes("prov5")},
  {id:"banner_mountain",    name:"Mountain Rivers",            desc:"Rocky Mountain streams and emerald pools.",               unlockDesc:"Catch a fish in BC or AB",                            unlockCondition:(c)=>c.some(x=>["BC","AB"].includes(x.province))},
  {id:"banner_ice",         name:"Ice Fishing Sunrise",        desc:"Pre-dawn on the ice. Frozen and perfect.",               unlockDesc:"Log a catch in Dec, Jan, or Feb",                     unlockCondition:(c,u)=>c.some(x=>[12,1,2].includes(parseInt((x.date||"").slice(5,7))))||(u.achievements||[]).includes("ice")},
  {id:"banner_prairie",     name:"Prairie Sunset",             desc:"Golden hour on a Manitoba walleye lake.",                 unlockDesc:"Catch 10 fish on Prairie lakes (MB, SK, AB)",         unlockCondition:(c)=>c.filter(x=>["MB","SK","AB"].includes(x.province)).length>=10},
  {id:"banner_muskie",      name:"Fish of 10,000 Casts",       desc:"Dark water, big baits, and the shadow of a monster.",    unlockDesc:"Catch a Muskellunge",                                 unlockCondition:(c,u)=>c.some(x=>x.species==="Muskellunge")||(u.achievements||[]).includes("muskie")},
  {id:"banner_master",      name:"Master Angler",              desc:"The crown jewel. Only the elite wear this.",             unlockDesc:"Reach Master Angler rank (250,000 pts)",              unlockCondition:(c)=>calcScore(c)>=250000},
  {id:"banner_sturgeon",    name:"Living Fossil",              desc:"136 million years. The lake sturgeon endures.",          unlockDesc:"Catch a Lake Sturgeon",                               unlockCondition:(c,u)=>c.some(x=>x.species==="Lake Sturgeon")||(u.achievements||[]).includes("sturge")},
  {id:"banner_trophy",      name:"Trophy Wall",                desc:"Your personal hall of fame.",                            unlockDesc:"Land 5 trophy fish",                                  unlockCondition:(c,u)=>(u.achievements||[]).includes("t5")||c.filter(isTrophy).length>=5},
];

function getOwnedBanners(user, catches){
  const base = PROFILE_BANNERS.filter(b=>b.default||b.unlockCondition(catches,user)).map(b=>b.id);
  // Province banners — home province is ALWAYS free, others need purchase
  const provBanners = Object.keys(PROVINCE_BANNER_META).filter(code=>{
    if(code===user.province) return true;               // free
    return (user.owned||[]).includes("prov_banner_"+code); // purchased
  }).map(code=>"prov_banner_"+code);
  return [...base, ...provBanners];
}

const BANNER_DEFS = {
  banner_default:  {colors:["#0d1117","#1c2333"],          accent:"#00d4ff44", text:"REELNORTH ANGLER"},
  banner_northern: {colors:["#000814","#001a0a","#0a0014"], accent:"#00ff8844", text:"NORTHERN LIGHTS"},
  banner_mountain: {colors:["#1a2a1a","#2d4a2d","#1a3020"], accent:"#87ceeb44", text:"MOUNTAIN RIVERS"},
  banner_ice:      {colors:["#080814","#1a3a5a","#b8d4e888"],accent:"#b8d4e844", text:"ICE FISHING"},
  banner_prairie:  {colors:["#1a0a00","#3a1a00","#8b3a0a"], accent:"#ff8c0044", text:"PRAIRIE SUNSET"},
  banner_muskie:   {colors:["#000a00","#0a1a08","#0d2a10"], accent:"#4aaa6a44", text:"10,000 CASTS"},
  banner_master:   {colors:["#1a1000","#3a2800","#1a0800"], accent:"#C4A35A44", text:"MASTER ANGLER"},
  banner_sturgeon: {colors:["#000a04","#0a1a10","#002008"], accent:"#5a8a6a44", text:"LIVING FOSSIL"},
  banner_trophy:   {colors:["#1a0a00","#2a1500","#3a2000"], accent:"#C4A35A44", text:"TROPHY WALL"},
};

function BannerSVG({bannerId, height=180, style:s}){
  if(bannerId&&bannerId.startsWith("prov_banner_")){
    return <ProvinceBannerImg code={bannerId.slice(12)} height={height} style={s}/>;
  }
  const def = BANNER_DEFS[bannerId||"banner_default"] || BANNER_DEFS.banner_default;
  const colors = def.colors;
  const gradStops = colors.map((c,i)=>`${c} ${Math.round(i*100/(colors.length-1))}%`).join(", ");
  return(
    <div style={{
      width:"100%", height:height||180,
      background:`linear-gradient(135deg, ${gradStops})`,
      position:"relative", overflow:"hidden", borderRadius:"inherit",
      display:"flex", alignItems:"center", justifyContent:"center",
      ...(s||{})
    }}>
      <div style={{
        color:def.accent, fontSize:Math.max(10,Math.floor((height||180)*.18)),
        fontWeight:900, letterSpacing:"0.15em", fontFamily:"system-ui",
        textTransform:"uppercase", userSelect:"none", pointerEvents:"none",
        textShadow:"0 0 40px currentColor",
      }}>{def.text}</div>
    </div>
  );
}

function BannerPicker({user, catches, currentBanner, onSelect, onClose}){
  const owned = new Set(getOwnedBanners(user, catches));
  const[preview, setPreview] = useState(currentBanner||"banner_default");
  return(
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"#000d",zIndex:600,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(T.accent,.4),borderRadius:20,padding:24,maxWidth:700,width:"100%",maxHeight:"90vh",overflowY:"auto"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div style={{color:T.accent,fontWeight:700,fontSize:16}}>🖼️ Profile Banners</div>
          <GBtn onClick={onClose}>✕ Close</GBtn>
        </div>

        {/* Preview */}
        <div style={{height:140,borderRadius:12,overflow:"hidden",border:`1px solid ${T.border}`,marginBottom:16,position:"relative"}}>
          <BannerSVG bannerId={preview} height={140}/>
          <div style={{position:"absolute",bottom:8,right:10,background:"rgba(0,0,0,.6)",color:T.muted,fontSize:10,padding:"2px 8px",borderRadius:6}}>
            {PROFILE_BANNERS.find(b=>b.id===preview)?.name}
          </div>
        </div>
        {/* Achievement banners */}
        <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:".07em",marginBottom:8}}>🏆 Achievement Banners</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:18}}>
          {PROFILE_BANNERS.map(banner=>{
            const isOwned = owned.has(banner.id);
            const isActive = preview===banner.id;
            const isEquipped = currentBanner===banner.id;
            return(
              <div key={banner.id} onClick={()=>isOwned&&setPreview(banner.id)}
                style={{borderRadius:10,overflow:"hidden",border:`2px solid ${isActive?T.accent:isOwned?T.border:T.dim}`,cursor:isOwned?"pointer":"default",opacity:isOwned?1:.5,position:"relative"}}>
                <div style={{height:56,position:"relative"}}>
                  <BannerSVG bannerId={banner.id} height={56}/>
                  {!isOwned&&<div style={{position:"absolute",inset:0,background:"rgba(0,0,0,.6)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>🔒</div>}
                  {isEquipped&&<div style={{position:"absolute",top:3,right:3,background:T.accentD,color:"#000",fontSize:7,fontWeight:700,padding:"1px 5px",borderRadius:3}}>ON</div>}
                </div>
                <div style={{background:T.bg,padding:"6px 8px"}}>
                  <div style={{color:isOwned?T.text:T.dim,fontWeight:700,fontSize:10}}>{banner.name}</div>
                  <div style={{color:T.muted,fontSize:8}}>{isOwned?banner.desc:banner.unlockDesc}</div>
                </div>
              </div>
            );
          })}
        </div>
        {/* Province banners */}
        <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:".07em",marginBottom:8}}>🍁 Province Banners</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
          {Object.entries(PROVINCE_BANNER_META).map(([code,meta])=>{
            const bid="prov_banner_"+code;
            const isHome=code===user.province;
            const isOwned=owned.has(bid);
            const isActive=preview===bid;
            const isEquipped=currentBanner===bid;
            return(
              <div key={bid} onClick={()=>(isOwned||isHome)&&setPreview(bid)}
                style={{borderRadius:10,overflow:"hidden",border:`2px solid ${isActive?T.accent:isHome?"rgba(6,255,165,.5)":isOwned?T.border:"#333"}`,cursor:(isOwned||isHome)?"pointer":"default",position:"relative"}}>
                <div style={{height:56,position:"relative"}}>
                  <ProvinceBannerImg code={code} height={56}/>
                  {!isOwned&&!isHome&&<div style={{position:"absolute",inset:0,background:"rgba(0,0,0,.55)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2}}>
                    <span style={{fontSize:13}}>🔒</span>
                    <span style={{color:T.accentC,fontSize:8,fontWeight:700}}>🪙{meta.price}</span>
                  </div>}
                  {isHome&&isOwned&&<div style={{position:"absolute",top:3,left:3,background:"rgba(6,255,165,.9)",color:"#000",fontSize:7,fontWeight:700,padding:"1px 5px",borderRadius:3}}>HOME</div>}
                  {isEquipped&&<div style={{position:"absolute",top:3,right:3,background:T.accentD,color:"#000",fontSize:7,fontWeight:700,padding:"1px 5px",borderRadius:3}}>ON</div>}
                </div>
                <div style={{background:T.bg,padding:"6px 8px"}}>
                  <div style={{color:isOwned?T.text:T.dim,fontWeight:700,fontSize:10}}>{meta.name}</div>
                  <div style={{color:T.muted,fontSize:8}}>{isHome?"🏠 Free — your province":isOwned?"Unlocked":`Shop: 🪙${meta.price}`}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",gap:10,marginTop:16}}>
          <PBtn onClick={()=>{onSelect(preview);onClose();}} style={{flex:1}}>Set as Banner</PBtn>
          <GBtn onClick={onClose} style={{flex:1}}>Cancel</GBtn>
        </div>
      </div>
    </div>
  );
}

function ProfilePage({user,catches,onLogout,onUpdate}){
  const[editing,setEditing]=useState(false);
  const[showAv,setShowAv]=useState(false);
  const[showBanner,setShowBanner]=useState(false);
  const[pf,setPf]=useState({username:user.username,location:user.location,province:user.province||"MB",bio:user.bio||""});
  const[pfErr,setPfErr]=useState("");
  const[pw,setPw]=useState({cur:"",next:"",conf:""});
  const[pwErr,setPwErr]=useState("");
  const[pwOk,setPwOk]=useState(false);
  const[picPreview,setPicPreview]=useState(user.profilePic||null);
  const fileRef=useRef();
  const score=calcScore(catches);
  const rank=getRank(score);
  const activeBanner=user.banner||"banner_default";
  const ownedBanners=getOwnedBanners(user,catches);

  function saveProfile(){
    if(!pf.username.trim()){setPfErr("Username cannot be empty.");return;}
    if(DB.users.find(u=>u.id!==user.id&&u.username.toLowerCase()===pf.username.toLowerCase())){setPfErr("Username taken.");return;}
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx]={...DB.users[idx],...pf,profilePic:picPreview};
    onUpdate({...DB.users[idx]});setEditing(false);setPfErr("");
  }
  function changePw(){
    setPwErr("");setPwOk(false);
    if(pw.cur!==user.password){setPwErr("Current password incorrect.");return;}
    if(pw.next.length<6){setPwErr("New password must be 6+ chars.");return;}
    if(pw.next!==pw.conf){setPwErr("Passwords don't match.");return;}
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx].password=pw.next;
    onUpdate({...DB.users[idx]});setPw({cur:"",next:"",conf:""});setPwOk(true);
  }
  function handlePic(e){
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{setPicPreview(ev.target.result);const idx=DB.users.findIndex(u=>u.id===user.id);DB.users[idx].profilePic=ev.target.result;onUpdate({...DB.users[idx]});};
    reader.readAsDataURL(file);
  }
  function saveAv(av){
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx].avatar=av;onUpdate({...DB.users[idx]});setShowAv(false);
  }
  function saveBanner(bannerId){
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx].banner=bannerId;onUpdate({...DB.users[idx]});scheduleSave(DB.users[idx]);
  }

  if(showAv)return <AvatarBuilder user={user} onSave={saveAv} onClose={()=>setShowAv(false)}/>;

  return(
    <div>
      {showBanner&&<BannerPicker user={user} catches={catches} currentBanner={activeBanner} onSelect={saveBanner} onClose={()=>setShowBanner(false)}/>}

      {/* ── Profile hero card with banner ── */}
      <Card style={{marginBottom:18,padding:0,overflow:"hidden",position:"relative"}}>
        {/* Banner */}
        <div style={{height:160,position:"relative",cursor:"pointer"}} onClick={()=>setShowBanner(true)}>
          <BannerSVG bannerId={activeBanner} height={160}/>
          {/* Change banner button */}
          <div style={{position:"absolute",top:10,right:10,background:"rgba(0,0,0,.6)",backdropFilter:"blur(4px)",color:"#fff",fontSize:10,fontWeight:600,padding:"4px 10px",borderRadius:6,display:"flex",alignItems:"center",gap:4}}>
            🖼️ Change Banner · {ownedBanners.length}/{PROFILE_BANNERS.length} unlocked
          </div>
          {/* Rank badge overlay on banner */}
          <div style={{position:"absolute",bottom:10,right:12,background:`rgba(${rgb(rank.color)},.15)`,border:`1px solid ${rank.color}40`,borderRadius:10,padding:"4px 12px",backdropFilter:"blur(8px)"}}>
            <span style={{color:rank.color,fontWeight:700,fontSize:13}}>{rank.icon} {rank.name}</span>
          </div>
        </div>
        {/* Profile info below banner */}
        <div style={{padding:"0 22px 20px",position:"relative"}}>
          {/* Avatar floated up over banner */}
          <div style={{display:"flex",alignItems:"flex-end",gap:16,marginTop:-36,marginBottom:12}}>
            <div style={{position:"relative",cursor:"pointer",flexShrink:0}} onClick={()=>fileRef.current.click()}>
              {picPreview
                ?<img src={picPreview} alt="profile" style={{width:80,height:80,borderRadius:"50%",objectFit:"cover",border:`3px solid ${T.card}`,boxShadow:`0 0 0 2px ${rank.color}`}}/>
                :<div style={{width:80,height:80,borderRadius:"50%",background:`rgba(${rgb(rank.color)},.2)`,border:`3px solid ${T.card}`,boxShadow:`0 0 0 2px ${rank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,fontWeight:700,color:rank.color}}>{initials(user.username)}</div>
              }
              <div style={{position:"absolute",bottom:2,right:2,background:T.accent,borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10}}>📷</div>
              <input type="file" accept="image/*" ref={fileRef} onChange={handlePic} style={{display:"none"}}/>
            </div>
            <div style={{flex:1,paddingBottom:4}}>
              <div style={{color:T.text,fontSize:22,fontWeight:800,letterSpacing:"-.01em"}}>{user.username}</div>
              <div style={{color:T.muted,fontSize:13,marginTop:2}}>{user.location} · Since {user.joined}</div>
            </div>
            <div style={{display:"flex",gap:8,paddingBottom:4}}>
              <PBtn onClick={()=>setShowAv(true)} style={{fontSize:12,padding:"8px 14px"}}>🎨 Avatar</PBtn>
              <button onClick={()=>setShowBanner(true)} style={{background:T.bg,border:`1px solid ${T.border}`,color:T.muted,borderRadius:10,padding:"8px 14px",fontSize:12,cursor:"pointer",fontWeight:600}}>🖼️ Banner</button>
            </div>
          </div>
          {user.bio&&<div style={{color:T.muted,fontSize:13,fontStyle:"italic",marginBottom:12}}>"{user.bio}"</div>}
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <Coin n={user.coins}/>
            <Pill color={rank.color}>{rank.icon} {rank.name}</Pill>
            <Pill color={T.accentB}>🔥 {user.loginStreak||0} days</Pill>
            <Pill color={T.accentE}>🖼️ {ownedBanners.length}/{PROFILE_BANNERS.length} banners</Pill>
          </div>
        </div>
      </Card>

      {/* ── Banner unlock progress ── */}
      <Card style={{marginBottom:18}}>
        <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>🖼️ Banner Collection</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:8}}>
          {PROFILE_BANNERS.map(b=>{
            const isOwned=ownedBanners.includes(b.id);
            const isActive=activeBanner===b.id;
            return(
              <div key={b.id} onClick={()=>isOwned&&setShowBanner(true)}
                style={{borderRadius:8,overflow:"hidden",border:`1px solid ${isActive?T.accent:isOwned?T.accentD+"50":T.border}`,cursor:isOwned?"pointer":"default",opacity:isOwned?1:.4,position:"relative"}}>
                <div style={{height:44,position:"relative"}}>
                  <BannerSVG bannerId={b.id} height={44}/>
                  {!isOwned&&<div style={{position:"absolute",inset:0,background:"rgba(0,0,0,.5)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>🔒</div>}
                  {isActive&&<div style={{position:"absolute",top:2,right:2,background:T.accentD,color:"#000",fontSize:7,fontWeight:700,padding:"1px 4px",borderRadius:3}}>ON</div>}
                </div>
                <div style={{background:T.bg,padding:"4px 6px"}}>
                  <div style={{color:isOwned?T.muted:T.dim,fontSize:8,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{b.name}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{marginTop:10,color:T.muted,fontSize:11}}>
          {PROFILE_BANNERS.filter(b=>!ownedBanners.includes(b.id)).slice(0,1).map(b=>(
            <span key={b.id}>Next unlock: <span style={{color:T.accent,fontWeight:600}}>{b.name}</span> — {b.unlockDesc}</span>
          ))}
        </div>
      </Card>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <div>
          <Card style={{marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
              <div style={{color:T.text,fontWeight:700,fontSize:14}}>Profile Details</div>
              {!editing&&<button onClick={()=>setEditing(true)} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.accent,borderRadius:8,padding:"5px 12px",fontSize:11,cursor:"pointer"}}>Edit</button>}
            </div>
            {editing?(
              <>
                <TI label="Username" type="text" value={pf.username} onChange={e=>{setPf(p=>({...p,username:e.target.value}));setPfErr("");}}/>
                <Field label="Province">
                  <select value={pf.province} onChange={e=>setPf(p=>({...p,province:e.target.value}))} style={selSx}>
                    {PROVINCES.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
                  </select>
                </Field>
                <TI label="Location" type="text" value={pf.location} onChange={e=>setPf(p=>({...p,location:e.target.value}))}/>
                <Field label="Bio"><textarea value={pf.bio} onChange={e=>setPf(p=>({...p,bio:e.target.value}))} style={{...ISX,minHeight:60,resize:"vertical"}}/></Field>
                <ErrBox msg={pfErr}/>
                <div style={{display:"flex",gap:8}}><PBtn onClick={saveProfile} style={{width:"auto",padding:"8px 16px"}}>Save</PBtn><GBtn onClick={()=>{setEditing(false);setPfErr("");}}>Cancel</GBtn></div>
              </>
            ):(
              <>
                <SRow label="Username" value={user.username}/>
                <SRow label="Email" value={user.email}/>
                <SRow label="Province" value={PROVINCES.find(p=>p.code===user.province)?.name||user.province||"—"}/>
                <SRow label="Location" value={user.location}/>
                <SRow label="Member since" value={user.joined}/>
                <SRow label="Catches" value={catches.length}/>
                <SRow label="Achievements" value={`${(user.achievements||[]).length} / ${ACHIEVEMENTS.length}`}/>
              </>
            )}
          </Card>
        </div>
        <div>
          <Card style={{marginBottom:14}}>
            <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:14}}>Change Password</div>
            <PwI label="Current password" placeholder="••••••••" value={pw.cur} onChange={e=>{setPw(p=>({...p,cur:e.target.value}));setPwErr("");setPwOk(false);}}/>
            <PwI label="New password" placeholder="6+ chars" value={pw.next} onChange={e=>{setPw(p=>({...p,next:e.target.value}));setPwErr("");setPwOk(false);}}/>
            <PwI label="Confirm new" placeholder="Repeat" value={pw.conf} onChange={e=>{setPw(p=>({...p,conf:e.target.value}));setPwErr("");setPwOk(false);}}/>
            <ErrBox msg={pwErr}/><OkBox msg={pwOk?"Password updated!":""}/>
            <PBtn onClick={changePw} style={{width:"100%"}}>Update Password</PBtn>
          </Card>
          <Card style={{border:glowBorder(T.danger,.4)}}>
            <div style={{color:T.danger,fontWeight:700,fontSize:14,marginBottom:8}}>Sign Out</div>
            <div style={{color:T.muted,fontSize:12,marginBottom:14}}>You'll need to sign in again to access your catch log.</div>
            <button onClick={onLogout} style={{background:`rgba(${rgb(T.danger)},.1)`,color:T.danger,border:glowBorder(T.danger,.3),borderRadius:10,padding:"10px 18px",fontWeight:700,fontSize:13,cursor:"pointer",width:"100%"}}>Sign Out of ReelNorth Angler</button>
          </Card>
        </div>
      </div>
    </div>
  );
}

const SLOGANS = [
  {text:"Track every catch. Build your angler legacy.",    bg:"linear-gradient(90deg,#003366,#005fa3)", color:"#00d4ff"},
  {text:"Every catch tells your story.",                   bg:"linear-gradient(90deg,#1a0a00,#5a2800)", color:"#ffd166"},
  {text:"Log the catch. Chase the rank.",                  bg:"linear-gradient(90deg,#0a001a,#2a0050)", color:"#a78bfa"},
  {text:"Your catches. Your stats. Your legacy.",          bg:"linear-gradient(90deg,#001a10,#004d2c)", color:"#06ffa5"},
  {text:"Built for anglers who keep score.",               bg:"linear-gradient(90deg,#1a0010,#55003a)", color:"#ff6b9d"},
  {text:"Where catches become achievements.",              bg:"linear-gradient(90deg,#001a33,#004466)", color:"#00d4ff"},
  {text:"Built for fish, stats, and bragging rights.",     bg:"linear-gradient(90deg,#1a1000,#4d3000)", color:"#ffd166"},
];

function SloganBanner(){
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(()=>{
    const cycle = setInterval(()=>{
      setVisible(false);
      setTimeout(()=>{
        setIdx(i=>(i+1)%SLOGANS.length);
        setVisible(true);
      }, 400);
    }, 4000);
    return ()=>clearInterval(cycle);
  },[]);
  const s = SLOGANS[idx];
  return (
    <div style={{background:s.bg, height:34, display:"flex", alignItems:"center", justifyContent:"center", position:"relative", overflow:"hidden", flexShrink:0, borderBottom:`1px solid rgba(255,255,255,.06)`}}>
      <style>{`
        @keyframes sloganIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes sloganOut{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-8px)}}
        @keyframes rankPulse{0%,100%{opacity:1}50%{opacity:.6}}
        @keyframes rankFlame{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}
        @keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        .slogan-text{animation: sloganIn .35s ease forwards;}
        .slogan-text.hiding{animation: sloganOut .35s ease forwards;}
        /* ── Motion System ─────────────────────────────────────── */
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes scaleIn{from{opacity:0;transform:scale(.88)}to{opacity:1;transform:scale(1)}}
        @keyframes scaleInBounce{0%{opacity:0;transform:scale(.7)}70%{transform:scale(1.06)}100%{opacity:1;transform:scale(1)}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
        @keyframes xpFloat{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-52px) scale(1.3)}}
        @keyframes confettiFall{0%{transform:translateY(-10px) rotate(0deg);opacity:1}100%{transform:translateY(80px) rotate(720deg);opacity:0}}
        @keyframes rankUp{0%{transform:scale(1)}30%{transform:scale(1.18)}60%{transform:scale(.95)}100%{transform:scale(1)}}
        @keyframes glowPulse{0%,100%{box-shadow:0 0 8px currentColor}50%{box-shadow:0 0 24px currentColor,0 0 48px currentColor}}
        @keyframes unlockReveal{0%{opacity:0;transform:scale(.5) rotate(-15deg)}60%{transform:scale(1.1) rotate(4deg)}100%{opacity:1;transform:scale(1) rotate(0deg)}}
        @keyframes cardHover{to{transform:translateY(-3px);box-shadow:0 8px 32px rgba(0,212,255,.18)}}
        @keyframes skeletonWave{0%{background-position:200% 0}100%{background-position:-200% 0}}
        .anim-fade-up{animation:fadeUp .4s cubic-bezier(.22,1,.36,1) forwards}
        .anim-scale-in{animation:scaleIn .3s cubic-bezier(.22,1,.36,1) forwards}
        .anim-bounce{animation:scaleInBounce .5s cubic-bezier(.22,1,.36,1) forwards}
        .skeleton{background:linear-gradient(90deg,#1c2333 25%,#243040 50%,#1c2333 75%);background-size:200% 100%;animation:skeletonWave 1.4s ease infinite}
        .card-hover{transition:transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s ease}
        .card-hover:hover{transform:translateY(-3px);box-shadow:0 8px 32px rgba(0,212,255,.15)}
        .btn-press{transition:transform .1s ease,filter .1s ease}
        .btn-press:active{transform:scale(.95);filter:brightness(.9)}
        .glow-pulse{animation:glowPulse 2s ease infinite}

      `}</style>
      {/* shimmer strip */}
      <div style={{position:"absolute",inset:0,background:"linear-gradient(90deg,transparent 0%,rgba(255,255,255,.04) 50%,transparent 100%)",pointerEvents:"none"}}/>
      <div className={`slogan-text${!visible?" hiding":""}`} style={{color:s.color, fontWeight:700, fontSize:12, letterSpacing:".06em", textAlign:"center", textShadow:`0 0 18px ${s.color}88`, userSelect:"none"}}>
        🎣 &nbsp;{s.text}&nbsp; 🎣
      </div>
      {/* dot indicators */}
      <div style={{position:"absolute",right:14,display:"flex",gap:4,alignItems:"center"}}>
        {SLOGANS.map((_,i)=><div key={i} style={{width:i===idx?14:5,height:5,borderRadius:3,background:i===idx?s.color:"rgba(255,255,255,.18)",transition:"all .3s"}}/>)}
      </div>
    </div>
  );
}

const DURATIONS  = ["Half day","Full day","2 days","3 days","4 days","5+ days","Weekend","Week"];
const COMPANIONS = ["Solo","With partner","With buddy","With friends","With guide","Family trip","Group / Tournament"];
const RATINGS    = [1,2,3,4,5];
const FUEL_UNITS = ["litres","gallons"];
const BOAT_TYPES = ["No boat (shore)","Canoe/Kayak","Aluminum boat","Bass boat","Pontoon","Jet boat","Charter boat","Float plane in","ATV access","Hike in","Ice hut"];

const LAKE_INTEL = {
  "Lake Winnipeg":    {species:["Walleye","Sauger","Yellow Perch","Northern Pike","Channel Catfish"],lures:["Jig & Twister","Live Minnow","Lindy Rig","Blade Bait"],notes:"Best walleye on wind-blown points at dawn. Sauger near river mouths. Massive lake — watch for weather."},
  "Red River":        {species:["Channel Catfish","Sauger","Walleye","Goldeye"],lures:["Chicken Liver","Cut Bait","Jig & Twister","Blade Bait"],notes:"World-class channel cat fishery. Night fish for cats. Walleye downstream of Lockport."},
  "Lake Manitoba":    {species:["Walleye","Northern Pike","Yellow Perch","Channel Catfish"],lures:["Jig & Twister","Spinnerbait","Live Minnow","Rapala"],notes:"Shallow and productive. Pike in the weeds. Walleye on rocky reefs."},
  "Tobin Lake":       {species:["Walleye","Northern Pike","Lake Trout","Yellow Perch"],lures:["Jig & Twister","Blade Bait","Lindy Rig","Rapala"],notes:"One of Canada's finest walleye fisheries. Trophy walleye over 10 lbs possible."},
  "Lac La Ronge":     {species:["Walleye","Northern Pike","Lake Trout"],lures:["Jig & Twister","Spoon","Large Bucktail"],notes:"Remote Saskatchewan gem. Clear water — downsize your presentation."},
  "Lake of the Woods":{species:["Muskellunge","Walleye","Smallmouth Bass","Northern Pike"],lures:["Large Bucktail","Jig & Twister","Tube Jig","Glide Bait"],notes:"World-class muskie and walleye. Thousands of islands. Guide recommended for first trip."},
  "Georgian Bay":     {species:["Smallmouth Bass","Walleye","Northern Pike","Lake Trout"],lures:["Tube Jig","Drop Shot","Jig & Twister","Spoon"],notes:"Clear rocky water. Smallmouth on every point. Walleye deeper in summer."},
  "Muskoka Lakes":    {species:["Muskellunge","Smallmouth Bass","Walleye","Lake Trout"],lures:["Large Bucktail","Tube Jig","Jig & Twister","Rapala"],notes:"Cottage country muskie mecca. Figure-8 at the boat. Post-cold-front can be tough."},
  "Fraser River":     {species:["Chinook Salmon","Coho Salmon","Sockeye Salmon","Rainbow Trout","Sturgeon"],lures:["Herring","Roe Bag / Spawn","Flasher + Hoochie","Spoon"],notes:"World's greatest salmon river. Check DFO for current openings. Sturgeon catch-and-release only."},
  "Bow River":        {species:["Brown Trout","Rainbow Trout","Brook Trout"],lures:["Fly (Nymph)","Fly (Dry)","Rapala"],notes:"Blue-ribbon trout stream. Walk-wade only in many sections. Evening rises can be spectacular."},
  "Miramichi River":  {species:["Brook Trout","Smallmouth Bass"],lures:["Fly (Dry)","Fly (Nymph)","Small Minnow"],notes:"Atlantic salmon capital of the world. Check DFO licence requirements. Fly fishing tradition runs deep."},
  "Restigouche River":{species:["Brook Trout","Northern Pike"],lures:["Fly (Dry)","Fly (Nymph)","Large Bucktail"],notes:"Legendary salmon river. Old money fly fishing culture. Guide strongly recommended."},
  "Great Bear Lake":  {species:["Lake Trout","Northern Pike","Arctic Grayling"],lures:["Spoon","Large Rapala","Tube Jig","Fly (Dry)"],notes:"World's best lake trout fishery. World record territory. Fly-in only. Prepare for remote conditions."},
  "Great Slave Lake": {species:["Lake Trout","Walleye","Northern Pike"],lures:["Spoon","Jig & Twister","Large Bucktail"],notes:"NWT gem. Lake trout near rocky reefs. Walleye are overlooked and excellent."},
  "Yukon River":      {species:["Chinook Salmon","Arctic Grayling","Lake Trout"],lures:["Large Bucktail","Fly (Dry)","Spoon"],notes:"True wilderness. Check Yukon Fish & Wildlife regulations. Salmon runs in July-August."},
  "Reindeer Lake":    {species:["Lake Trout","Northern Pike","Walleye"],lures:["Spoon","Large Bucktail","Jig & Twister"],notes:"Remote northern Saskatchewan. Fly-in camps only. Untouched water with huge fish."},
  "Lake Nipissing":   {species:["Walleye","Northern Pike","Smallmouth Bass","Yellow Perch"],lures:["Jig & Twister","Lindy Rig","Tube Jig","Live Minnow"],notes:"North Bay's crown jewel. Walleye on the reefs. Guide licensing area — respect quotas."},
  "Lake Erie":        {species:["Walleye","Yellow Perch","Smallmouth Bass"],lures:["Blade Bait","Lindy Rig","Rapala","Tube Jig"],notes:"World's walleye capital. Best trolling in fall. Perch jigging excellent year-round."},
  "Kluane Lake":      {species:["Lake Trout","Northern Pike","Arctic Grayling"],lures:["Spoon","Large Rapala","Fly (Dry)"],notes:"Yukon wilderness under St. Elias Mountains. Lake trout to 30+ lbs. Stunning scenery."},
  "Baker Lake":       {species:["Lake Trout","Arctic Grayling"],lures:["Spoon","Fly (Dry)","Large Rapala"],notes:"True Arctic. Fly-in only. Lake trout and char in crystal clear water. Prepare for all weather."},
};

function useLocationSuggestions(location){
  return LAKE_INTEL[location]||null;
}

function LocationIntelCard({location, onPickSpecies, onPickLure}){
  const intel = useLocationSuggestions(location);
  if(!intel) return null;
  return(
    <div style={{background:"linear-gradient(135deg,#0d1f2e,#0d2a10)",border:glowBorder(T.accent,.3),borderRadius:10,padding:"12px 14px",marginBottom:12}}>
      <div style={{color:T.accent,fontSize:11,fontWeight:700,letterSpacing:".08em",textTransform:"uppercase",marginBottom:6}}>🧠 Smart Suggestions for {location}</div>
      <div style={{color:T.muted,fontSize:11,lineHeight:1.5,marginBottom:10}}>{intel.notes}</div>
      <div style={{marginBottom:8}}>
        <div style={{color:T.muted,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:5}}>Likely Species</div>
        <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
          {intel.species.map(s=>{
            const info=SPECIES[s]||{};
            return <button key={s} type="button" onClick={()=>onPickSpecies&&onPickSpecies(s)} style={{background:`rgba(${rgb(info.color||T.accent)},.12)`,color:info.color||T.accent,border:`1px solid ${info.color||T.accent}40`,borderRadius:20,padding:"2px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>{s}</button>;
          })}
        </div>
      </div>
      <div>
        <div style={{color:T.muted,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:5}}>Top Lures & Baits</div>
        <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
          {intel.lures.map(l=><button key={l} type="button" onClick={()=>onPickLure&&onPickLure(l)} style={{background:`rgba(${rgb(T.accentC)},.1)`,color:T.accentC,border:`1px solid ${T.accentC}40`,borderRadius:20,padding:"2px 10px",fontSize:10,fontWeight:600,cursor:"pointer"}}>{l}</button>)}
        </div>
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════
//  BAG LIMITS DATA — per province, per species
// ══════════════════════════════════════════════════════════
const BAG_LIMITS = {
  AB:{
    name:"Alberta",
    licenseTypes:["Sport Licence","Conservation Licence"],
    limits:[
      {species:"Walleye",         sport:"5 (only 1 over 50cm)",          conservation:"2"},
      {species:"Northern Pike",   sport:"10",                             conservation:"5"},
      {species:"Lake Trout",      sport:"3",                              conservation:"2"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"2"},
      {species:"Whitefish",       sport:"15",                             conservation:"5"},
      {species:"Yellow Perch",    sport:"25",                             conservation:"10"},
      {species:"Largemouth Bass", sport:"5",                              conservation:"2"},
      {species:"Smallmouth Bass", sport:"5",                              conservation:"2"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"Licence required for anyone 16+. Conservation licence allows fewer fish but costs less. Check AEP for zone-specific rules.",
    url:"https://www.alberta.ca/fishing"
  },
  MB:{
    name:"Manitoba",
    licenseTypes:["Ordinary Licence","Conservation Licence"],
    limits:[
      {species:"Walleye",         sport:"4 (only 1 over 55cm)",          conservation:"2"},
      {species:"Sauger",          sport:"4 combined with Walleye",        conservation:"2 combined"},
      {species:"Northern Pike",   sport:"4",                              conservation:"2"},
      {species:"Muskellunge",     sport:"1 (min 76cm)",                   conservation:"Catch & Release ONLY"},
      {species:"Lake Trout",      sport:"3",                              conservation:"1"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"2"},
      {species:"Yellow Perch",    sport:"20",                             conservation:"8"},
      {species:"Largemouth Bass", sport:"6",                              conservation:"3"},
      {species:"Smallmouth Bass", sport:"6",                              conservation:"3"},
      {species:"Channel Catfish", sport:"8",                              conservation:"4"},
      {species:"Freshwater Drum", sport:"No limit",                       conservation:"No limit"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
      {species:"Common Carp",     sport:"No limit",                       conservation:"No limit"},
    ],
    notes:"Manitoba residents and non-residents need a licence. Conservation licence is lower cost but has stricter limits. Many lakes have special slot limits — always check before fishing a new body of water.",
    url:"https://www.gov.mb.ca/fish"
  },
  SK:{
    name:"Saskatchewan",
    licenseTypes:["Sport Licence","Conservation Licence"],
    limits:[
      {species:"Walleye",         sport:"4 (only 1 over 50cm)",          conservation:"2"},
      {species:"Sauger",          sport:"4 combined with Walleye",        conservation:"2 combined"},
      {species:"Northern Pike",   sport:"8",                              conservation:"4"},
      {species:"Lake Trout",      sport:"3",                              conservation:"2"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"2"},
      {species:"Yellow Perch",    sport:"25",                             conservation:"10"},
      {species:"Largemouth Bass", sport:"5",                              conservation:"2"},
      {species:"Smallmouth Bass", sport:"5",                              conservation:"2"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"Saskatchewan operates a two-licence system. Conservation licence is cheaper but allows fewer fish. Zone-specific rules apply — visit SaskFish for your zone.",
    url:"https://www.saskatchewan.ca/fishing"
  },
  ON:{
    name:"Ontario",
    licenseTypes:["Sport Licence","Conservation Licence"],
    limits:[
      {species:"Walleye",         sport:"6 (only 2 over 46cm)",          conservation:"2"},
      {species:"Northern Pike",   sport:"6",                              conservation:"2"},
      {species:"Muskellunge",     sport:"1 (min 114cm in most zones)",    conservation:"Catch & Release ONLY"},
      {species:"Largemouth Bass", sport:"6",                              conservation:"2"},
      {species:"Smallmouth Bass", sport:"6",                              conservation:"2"},
      {species:"Lake Trout",      sport:"2",                              conservation:"1"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"2"},
      {species:"Brook Trout",     sport:"5",                              conservation:"2"},
      {species:"Yellow Perch",    sport:"50",                             conservation:"25"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"Ontario licences are zone-based. Seasons and limits vary by Fisheries Management Zone. Many waters have specific rules — always check the Ontario Fishing Regulations Summary for your zone.",
    url:"https://www.ontario.ca/fishing-regulations"
  },
  BC:{
    name:"British Columbia",
    licenseTypes:["Basic Licence","Special Licences (salmon, steelhead)"],
    limits:[
      {species:"Rainbow Trout",   sport:"5 (varies by region)",          conservation:"2"},
      {species:"Largemouth Bass", sport:"5",                              conservation:"2"},
      {species:"Smallmouth Bass", sport:"5",                              conservation:"2"},
      {species:"Northern Pike",   sport:"10 (invasive — unlimited in some waters)",conservation:"10"},
      {species:"Lake Trout",      sport:"3",                              conservation:"1"},
      {species:"Walleye",         sport:"5",                              conservation:"2"},
      {species:"Chinook Salmon",  sport:"Varies by region — check regulations",conservation:"Check regs"},
    ],
    notes:"BC freshwater fishing requires a basic licence plus endorsements for certain species. Rules vary significantly by region and watershed. Always check current regulations at FrontCounter BC.",
    url:"https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing"
  },
  QC:{
    name:"Québec",
    licenseTypes:["Québec Fishing Licence"],
    limits:[
      {species:"Walleye",         sport:"5",                              conservation:"5"},
      {species:"Northern Pike",   sport:"6",                              conservation:"6"},
      {species:"Muskellunge",     sport:"1 (min 76cm)",                   conservation:"1"},
      {species:"Largemouth Bass", sport:"6",                              conservation:"6"},
      {species:"Smallmouth Bass", sport:"6",                              conservation:"6"},
      {species:"Lake Trout",      sport:"3",                              conservation:"3"},
      {species:"Brook Trout",     sport:"10",                             conservation:"10"},
      {species:"Yellow Perch",    sport:"20",                             conservation:"20"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"Québec does not use a two-licence system. Rules vary by zone. A fishing licence is required for anyone 18+. Certain controlled zones (ZEC) require separate permits.",
    url:"https://www.quebec.ca/fishing"
  },
  NB:{
    name:"New Brunswick",
    licenseTypes:["Resident","Non-Resident"],
    limits:[
      {species:"Largemouth Bass", sport:"5",                              conservation:"5"},
      {species:"Smallmouth Bass", sport:"5",                              conservation:"5"},
      {species:"Brook Trout",     sport:"10",                             conservation:"10"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"5"},
      {species:"Atlantic Salmon", sport:"Varies by river — check regs",  conservation:"Check regs"},
      {species:"Northern Pike",   sport:"6",                              conservation:"6"},
      {species:"Yellow Perch",    sport:"25",                             conservation:"25"},
    ],
    notes:"New Brunswick fishing licences are available at most sporting goods stores and online. Atlantic Salmon rules are particularly strict and vary by river system.",
    url:"https://www.gnb.ca/fishing"
  },
  NS:{
    name:"Nova Scotia",
    licenseTypes:["Resident","Non-Resident"],
    limits:[
      {species:"Largemouth Bass", sport:"5",                              conservation:"5"},
      {species:"Smallmouth Bass", sport:"5",                              conservation:"5"},
      {species:"Brook Trout",     sport:"10",                             conservation:"10"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"5"},
      {species:"Atlantic Salmon", sport:"Varies — check regulations",     conservation:"Check regs"},
      {species:"Yellow Perch",    sport:"25",                             conservation:"25"},
    ],
    notes:"Nova Scotia freshwater regulations vary by waterbody. Check the Nova Scotia Freshwater Fishing Guide for lakes and rivers with special rules.",
    url:"https://novascotia.ca/natr/fish/"
  },
  PEI:{
    name:"Prince Edward Island",
    licenseTypes:["Resident","Non-Resident"],
    limits:[
      {species:"Brook Trout",     sport:"10",                             conservation:"10"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"5"},
      {species:"Atlantic Salmon", sport:"Check regulations",              conservation:"Check regs"},
      {species:"Yellow Perch",    sport:"25",                             conservation:"25"},
      {species:"Largemouth Bass", sport:"5",                              conservation:"5"},
    ],
    notes:"PEI requires a licence for all persons 18+. Season dates and limits vary by species and waterbody.",
    url:"https://www.princeedwardisland.ca/fishing"
  },
  NL:{
    name:"Newfoundland & Labrador",
    licenseTypes:["Resident","Non-Resident","Salmon Licence"],
    limits:[
      {species:"Brook Trout",     sport:"10",                             conservation:"10"},
      {species:"Rainbow Trout",   sport:"5",                              conservation:"5"},
      {species:"Arctic Char",     sport:"5",                              conservation:"5"},
      {species:"Atlantic Salmon", sport:"Varies by river",                conservation:"Check regs"},
      {species:"Northern Pike",   sport:"10",                             conservation:"10"},
      {species:"Yellow Perch",    sport:"20",                             conservation:"20"},
    ],
    notes:"Atlantic Salmon regulations in NL are very specific by river. A Salmon Licence is required in addition to the basic licence. Check the NL Inland Fish and Wildlife Regulations.",
    url:"https://www.gov.nl.ca/ffa/fisheries/"
  },
  NT:{
    name:"Northwest Territories",
    licenseTypes:["Resident","Non-Resident"],
    limits:[
      {species:"Walleye",         sport:"8",                              conservation:"4"},
      {species:"Northern Pike",   sport:"10",                             conservation:"5"},
      {species:"Lake Trout",      sport:"5",                              conservation:"2"},
      {species:"Arctic Grayling", sport:"5",                              conservation:"3"},
      {species:"Whitefish",       sport:"15",                             conservation:"8"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"The NT has some of the best remote fishing in North America. Outfitter licences may apply for guided operations. Check Environment and Natural Resources NWT for current rules.",
    url:"https://www.enr.gov.nt.ca"
  },
  YT:{
    name:"Yukon",
    licenseTypes:["Resident","Non-Resident"],
    limits:[
      {species:"Rainbow Trout",   sport:"5",                              conservation:"2"},
      {species:"Lake Trout",      sport:"5",                              conservation:"2"},
      {species:"Northern Pike",   sport:"10",                             conservation:"5"},
      {species:"Arctic Grayling", sport:"5",                              conservation:"2"},
      {species:"Chinook Salmon",  sport:"Check regulations",              conservation:"Check regs"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"Yukon fishing requires a licence for all persons 16+. Non-residents must carry their licence at all times. Many rivers have specific rules for salmon.",
    url:"https://yukon.ca/en/outdoor-recreation-and-wildlife/fishing"
  },
  NU:{
    name:"Nunavut",
    licenseTypes:["Resident","Non-Resident"],
    limits:[
      {species:"Arctic Char",     sport:"5",                              conservation:"3"},
      {species:"Lake Trout",      sport:"5",                              conservation:"2"},
      {species:"Arctic Grayling", sport:"5",                              conservation:"3"},
      {species:"Northern Pike",   sport:"10",                             conservation:"5"},
      {species:"Lake Sturgeon",   sport:"Catch & Release ONLY",           conservation:"Catch & Release ONLY"},
    ],
    notes:"Nunavut offers world-class remote fishing. Subsistence fishing rights apply differently for Inuit residents. Contact Nunavut's Department of Environment for current regulations.",
    url:"https://www.gov.nu.ca/environment"
  },
};

// ══════════════════════════════════════════════════════════
//  FISH ID PAGE — standalone nav page
// ══════════════════════════════════════════════════════════
function FishIDPage({user, catches, setCatches, onAchievement, setNav}){
  const[img,setImg]=useState(null);
  const[loading,setLoading]=useState(false);
  const[result,setResult]=useState(null);
  const[saved,setSaved]=useState(false);
  const fileRef=useRef();

  function handlePhoto(e){
    const file=e.target.files[0];
    if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{setImg(ev.target.result);setResult(null);setSaved(false);};
    reader.readAsDataURL(file);
  }

  async function analyse(){
    if(!img)return;
    setLoading(true);setResult(null);setSaved(false);
    try{
      const resized=await new Promise(resolve=>{
        const canvas=document.createElement("canvas");
        const image=new Image();
        image.onload=()=>{
          const max=1000;
          let w=image.width,h=image.height;
          if(w>max||h>max){const r=Math.min(max/w,max/h);w=Math.round(w*r);h=Math.round(h*r);}
          canvas.width=w;canvas.height=h;
          canvas.getContext("2d").drawImage(image,0,0,w,h);
          resolve(canvas.toDataURL("image/jpeg",0.85));
        };
        image.src=img;
      });
      const base64=resized.split(",")[1];

      const resp=await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json","anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1100,
          messages:[{role:"user",content:[
            {type:"image",source:{type:"base64",media_type:"image/jpeg",data:base64}},
            {type:"text",text:`You are a fish biologist. Study this photo carefully and answer every yes/no question about what you literally see.

UNMISTAKABLE SHAPES — check FIRST:
Q_sturgeon: Bony armour scutes along back + long paddle snout + barbels under mouth?
Q_gar: Extremely long needle beak + hard diamond-shaped ganoid scales on body? (BOTH required)
Q_catfish: Barbels around mouth + completely smooth scaleless skin?
Q_carp: Large golden-brown scales + fleshy downward-protruding rubbery mouth?
Q_burbot: Eel-like slender body + single chin barbel + TWO dorsals (short first, very long second) + NO eyespot?
Q_bowfin: Single very long dorsal fin running most of body length + rounded tail + eyespot near tail base?
Q_drum: Deep rounded humped body + small mouth pointing DOWNWARD + silver-grey coloring?

IS THIS A TROUT, SALMON OR CHAR? (all have a small fleshy adipose fin between dorsal and tail)
Q_adipose: Small fleshy adipose fin present?

CHINOOK SALMON: Q_chinook_gums: Black gums and black inside of mouth? Q_chinook_both_lobes: Large black spots on BOTH upper AND lower tail lobes?
COHO SALMON: Q_coho_white_gums: Black mouth but WHITE gums along the gumline? Q_coho_upper_only: Spots on upper tail lobe only, lower lobe mostly clear?
CHUM SALMON: Q_chum_white_gums: White or pale gums with NO black in mouth? Q_chum_no_spots: Zero spots on tail fin? Q_chum_calico: Greenish-purple calico banding on body (spawning)?
PINK SALMON: Q_pink_hump: Large fleshy hump on back behind head? Q_pink_tiny: Fish clearly under 18 inches / 5 lbs?
SOCKEYE: Q_sockeye_red: Body is bright crimson or deep red? Q_sockeye_green_head: Green head + red body (spawning)?
ATLANTIC SALMON: Q_atlantic_x_spots: Spots on body are X-shaped or cross-shaped (not round circles)?

RAINBOW TROUT: Q_rb_stripe: Distinct pink or magenta horizontal band along the side from head to tail? Q_rb_black_spots: Small black spots on body AND dorsal fin AND tail together?
BROWN TROUT: Q_bt_red_spots: Red or orange spots on sides (often with pale blue-grey halos)? Q_bt_haloed_black: Large dark brown/black spots with pale whitish rings around them? Q_bt_brown: Golden-brown or olive-brown body color?
BROOK TROUT: Q_brk_blue_halos: Red or orange spots each with a distinct BLUE RING/HALO around them? Q_brk_worm: Worm-like squiggly yellowish markings on the back and dorsal fin? Q_brk_orange_fins: Lower fins are orange or red with a white edge followed by a black stripe?
LAKE TROUT: Q_lt_v_tail: Tail fin is VERY deeply forked — a clear V-shape with long pointed lobes? Q_lt_cream_spots: Spots are cream, white or pale yellow (NOT red, orange or black)? Q_lt_grey: Body is grey or dark olive-green?
ARCTIC CHAR: Q_char_pale_spots: Spots are PALE — pink, cream, or light orange (NOT dark black or brown)? Q_char_belly: Belly or lower sides are vivid orange or red? Q_char_silver: Silver or blue-grey body without worm markings?
WHITEFISH: Q_whitefish: Toothless small downward mouth + silver body + no spots + adipose fin + deeply forked tail?

WALLEYE & SAUGER — both have two dorsal fins, torpedo body, olive-gold coloring:
Q_walleye_tip: White or pale tip specifically on the BOTTOM lobe of the tail (not top)?
Q_walleye_eye: Large pearlescent glassy milky-white eye that reflects light?
Q_sauger_spots: Dark blotchy spots or saddle markings on the SPINY first dorsal fin (diagnostic sauger feature)?
Q_two_dorsals: Two clearly separate dorsal fins — one spiny, one soft-rayed?
Q_walleye_size: Fish appears 16-30 inches, slender torpedo body, olive-gold coloring?

YELLOW PERCH — very distinctive, should be easy:
Q_perch_bars: 6 to 9 dark olive-green or black vertical bars on a YELLOW or yellow-green body?
Q_perch_orange_fins: Orange or reddish-orange lower fins (pelvic and anal fins)?
Q_perch_small: Fish clearly under 14 inches / 1.5 lbs?
Q_perch_two_dorsals: Two separate dorsal fins visible?

LARGEMOUTH BASS:
Q_lm_mouth_past_eye: Mouth jaw extends PAST or BEHIND the eye when mouth is closed?
Q_lm_lateral_stripe: Dark greenish-black horizontal stripe running along the lateral line from head to tail?
Q_lm_body: Overall greenish body, large bass shape, deep oval body profile?

SMALLMOUTH BASS:
Q_sm_vertical_bars: Dark vertical bars on a BRONZE or brown body (bars run top to bottom)?
Q_sm_red_eye: Red or orange-red eye?
Q_sm_jaw: Jaw extends only to the MIDDLE of the eye — does NOT go past the eye?
Q_sm_bronze: Body is bronze, brown or olive-brown (not green)?

ROCK BASS:
Q_rock_red_eye: Very prominent bright RED eye?
Q_rock_chunky: Very chunky, rounded deep body — short and thick?
Q_rock_mottled: Reddish-brown or dark olive mottled/blotchy pattern on sides?
Q_rock_black_dot: Black spot at rear edge of gill cover?

SPOTTED BASS:
Q_spot_spots_row: Row of small dark spots along the lower sides of the body (below lateral line)?
Q_spot_jaw_mid: Jaw extends to middle of eye (like smallmouth, not past like largemouth)?
Q_spot_green: Greenish body like largemouth but smaller jaw and spots on lower body?

PIKE / MUSKIE / TIGER MUSKIE — all have long flat duck-bill snout and single dorsal fin far back:
Q_duckbill: Very long flat duck-bill shaped snout (longer than rest of head)?

NORTHERN PIKE:
Q_oval_spots: Cream, white or yellow bean/oval shaped spots on a DARK GREEN body (light spots on dark background)?
Q_pike_fully_scaled: Cheek appears fully scaled (pike have scales on both cheek and gill cover)?

MUSKELLUNGE:
Q_dark_on_light: Dark oval spots, vertical bars or blotches on a LIGHT grey, silver or olive-tan background (dark markings on light background — OPPOSITE of pike)?
Q_muskie_size: Fish appears large — over 30 inches?
Q_muskie_half_scaled: Only upper half of cheek is scaled, lower half unscaled (hard to see but try)?

TIGER MUSKIE (hybrid of Pike x Muskie — has BOTH pike and muskie features):
Q_tiger_bars: Distinct dark greenish VERTICAL BARS or TIGER STRIPE markings on a lighter background?
Q_tiger_mixed: Body shows a mix of oval spots AND vertical bars together?
Q_tiger_irregular: Pattern is irregular/mixed — not clean oval spots like pike, not clean bars like muskie?

ARCTIC GRAYLING (Thymallus arcticus):
Q_grayling_dorsal: Enormous sail-like dorsal fin — very tall and long, much larger than any other fin on the fish?
Q_grayling_purple: Dorsal fin has bright purple, blue or violet iridescent coloring or spots?
Q_grayling_silver: Body is silver or grey with scattered dark spots and an iridescent sheen?
Q_grayling_small_mouth: Small upturned mouth — much smaller than a trout of the same size?

GENERAL:
Q_elongated: Long slender torpedo body?
Q_deep_body: Deep rounded body profile?
Q_length_est: Estimated fish total length in inches (e.g. "12-16")?
Q_key_feature: One sentence — the single most distinctive feature you can see?

Respond ONLY with raw JSON no markdown:
{"Q_sturgeon":false,"Q_gar":false,"Q_catfish":false,"Q_carp":false,"Q_burbot":false,"Q_bowfin":false,"Q_drum":false,"Q_adipose":false,"Q_chinook_gums":false,"Q_chinook_both_lobes":false,"Q_coho_white_gums":false,"Q_coho_upper_only":false,"Q_chum_white_gums":false,"Q_chum_no_spots":false,"Q_chum_calico":false,"Q_pink_hump":false,"Q_pink_tiny":false,"Q_sockeye_red":false,"Q_sockeye_green_head":false,"Q_atlantic_x_spots":false,"Q_rb_stripe":false,"Q_rb_black_spots":false,"Q_bt_red_spots":false,"Q_bt_haloed_black":false,"Q_bt_brown":false,"Q_brk_blue_halos":false,"Q_brk_worm":false,"Q_brk_orange_fins":false,"Q_lt_v_tail":false,"Q_lt_cream_spots":false,"Q_lt_grey":false,"Q_char_pale_spots":false,"Q_char_belly":false,"Q_char_silver":false,"Q_whitefish":false,"Q_walleye_tip":false,"Q_walleye_eye":false,"Q_sauger_spots":false,"Q_two_dorsals":false,"Q_walleye_size":false,"Q_perch_bars":false,"Q_perch_orange_fins":false,"Q_perch_small":false,"Q_perch_two_dorsals":false,"Q_lm_mouth_past_eye":false,"Q_lm_lateral_stripe":false,"Q_lm_body":false,"Q_sm_vertical_bars":false,"Q_sm_red_eye":false,"Q_sm_jaw":false,"Q_sm_bronze":false,"Q_rock_red_eye":false,"Q_rock_chunky":false,"Q_rock_mottled":false,"Q_rock_black_dot":false,"Q_spot_spots_row":false,"Q_spot_jaw_mid":false,"Q_spot_green":false,"Q_oval_spots":false,"Q_pike_fully_scaled":false,"Q_dark_on_light":false,"Q_muskie_size":false,"Q_muskie_half_scaled":false,"Q_duckbill":false,"Q_tiger_bars":false,"Q_tiger_mixed":false,"Q_tiger_irregular":false,"Q_grayling_dorsal":false,"Q_grayling_purple":false,"Q_grayling_silver":false,"Q_grayling_small_mouth":false,"Q_elongated":false,"Q_deep_body":false,"Q_length_est":"16-20","Q_key_feature":"description"}`}
          ]}]
        })
      });

      if(!resp.ok){
        const err=await resp.json().catch(()=>({}));
        throw new Error(err?.error?.message||"API error "+resp.status);
      }
      const data=await resp.json();
      const rawText=(data.content||[]).find(b=>b.type==="text")?.text||"";
      if(!rawText) throw new Error("No response from API");
      const jsonMatch=rawText.match(/\{[\s\S]*\}/);
      if(!jsonMatch) throw new Error("No JSON found in response");
      const q=JSON.parse(jsonMatch[0]);

      let species="Unknown", confidence="medium", tip="";

      // ── 1. Unmistakable shapes ────────────────────────────────
      if(q.Q_sturgeon){
        species="Lake Sturgeon"; confidence="high";
        tip="Protected in most provinces — handle carefully and release immediately.";
      } else if(q.Q_gar && !q.Q_walleye_tip && !q.Q_walleye_eye){
        species="Longnose Gar"; confidence="high";
        tip="Use rope lures that tangle in their needle-like teeth, or live baitfish near the surface.";
      } else if(q.Q_catfish){
        species="Channel Catfish"; confidence="high";
        tip="Fish after dark with chicken liver or stink bait on a bottom rig near river bends.";
      } else if(q.Q_carp){
        species="Common Carp"; confidence="high";
        tip="Use boilies, corn or bread dough on a hair rig near muddy feeding areas.";
      } else if(q.Q_burbot){
        species="Burbot"; confidence="high";
        tip="Fish deep with dead smelt or cut bait. Best caught ice fishing in January when they spawn.";
      } else if(q.Q_bowfin){
        species="Bowfin"; confidence="high";
        tip="Use large spinners or live bait near weedy muddy-bottomed areas.";
      } else if(q.Q_drum){
        species="Freshwater Drum"; confidence="high";
        tip="Bottom fish with crawfish or nightcrawlers near river currents and mussel beds.";

      // ── 2. Arctic Grayling — check before trout (has adipose fin but unique dorsal) ──
      } else if(q.Q_adipose && q.Q_grayling_dorsal){
        species="Arctic Grayling"; confidence="high";
        tip="Use small dry flies, nymphs or small spinners in clear cold northern rivers. Found in the Yukon, NWT and northern BC. One of the most beautiful fish in Canada.";

      // ── 2. Arctic Grayling — has adipose fin but unique enormous dorsal fin ──
      } else if(q.Q_adipose && q.Q_grayling_dorsal){
        species="Arctic Grayling"; confidence="high";
        tip="Use small dry flies, nymphs or tiny spinners in clear cold northern rivers. Found in Yukon, NWT and northern BC.";

      // ── 2. Arctic Grayling — enormous sail dorsal fin is unmistakable ──
      } else if(q.Q_adipose && q.Q_grayling_dorsal){
        species="Arctic Grayling"; confidence="high";
        tip="Use small dry flies, nymphs or tiny spinners in clear cold northern rivers. Found in Yukon, NWT, northern BC and northern Quebec.";

      // ── 2. Arctic Grayling — enormous sail dorsal fin, unmistakable ──────────────
      } else if(q.Q_adipose && q.Q_grayling_dorsal){
        species="Arctic Grayling"; confidence="high";
        tip="Use small dry flies, nymphs or tiny spinners in cold clear northern rivers. Found in Yukon, NWT, northern BC, and northern Quebec.";

      // ── 3. Trout / Salmon / Char family (adipose fin) ─────────
      } else if(q.Q_adipose){

        // Salmon scoring
        let chinookSc=0,cohoSc=0,chumSc=0,pinkSc=0,sockeyeSc=0,atlanticSc=0;
        if(q.Q_chinook_gums)      chinookSc+=5;
        if(q.Q_chinook_both_lobes)chinookSc+=3;
        if(q.Q_coho_white_gums)   cohoSc+=4;
        if(q.Q_coho_upper_only)   cohoSc+=3;
        if(q.Q_chum_white_gums)   chumSc+=3;
        if(q.Q_chum_no_spots)     chumSc+=3;
        if(q.Q_chum_calico)       chumSc+=4;
        if(q.Q_pink_hump)         pinkSc+=5;
        if(q.Q_pink_tiny)         pinkSc+=2;
        if(q.Q_sockeye_red)       sockeyeSc+=5;
        if(q.Q_sockeye_green_head)sockeyeSc+=4;
        if(q.Q_atlantic_x_spots)  atlanticSc+=5;

        // Trout scoring
        let rbSc=0,btSc=0,brkSc=0,ltSc=0,charSc=0;
        if(q.Q_rb_stripe)         rbSc+=5;
        if(q.Q_rb_black_spots)    rbSc+=2;
        if(q.Q_bt_red_spots)      btSc+=4;
        if(q.Q_bt_haloed_black)   btSc+=3;
        if(q.Q_bt_brown)          btSc+=2;
        if(q.Q_brk_blue_halos)    brkSc+=5;
        if(q.Q_brk_worm)          brkSc+=4;
        if(q.Q_brk_orange_fins)   brkSc+=3;
        if(q.Q_lt_v_tail)         ltSc+=5;
        if(q.Q_lt_cream_spots)    ltSc+=4;
        if(q.Q_lt_grey)           ltSc+=2;
        if(q.Q_char_pale_spots)   charSc+=5;
        if(q.Q_char_belly)        charSc+=4;
        if(q.Q_char_silver)       charSc+=2;
        if(q.Q_brk_worm)          charSc-=3; // worm markings = NOT char
        if(q.Q_bt_haloed_black)   charSc-=3; // dark haloed = NOT char

        const salmonMax=Math.max(chinookSc,cohoSc,chumSc,pinkSc,sockeyeSc,atlanticSc);
        const troutMax =Math.max(rbSc,btSc,brkSc,ltSc,Math.max(0,charSc));

        if(q.Q_whitefish){
          species="Lake Whitefish"; confidence="high";
          tip="Use small jigs, grubs or maggots near the bottom in cold clear lakes.";
        } else if(salmonMax>=3 && salmonMax>=troutMax){
          if(chinookSc===salmonMax){species="Chinook Salmon";confidence=chinookSc>=5?"high":"medium";tip="The largest Pacific salmon. Use large spoons or herring rigs.";}
          else if(cohoSc===salmonMax){species="Coho Salmon";confidence=cohoSc>=4?"high":"medium";tip="Silver salmon. Use spoons or small plugs. Great for grilling.";}
          else if(chumSc===salmonMax){species="Chum Salmon";confidence=chumSc>=4?"high":"medium";tip="Dog salmon. Use spoons or flies near river mouths.";}
          else if(pinkSc===salmonMax){species="Pink Salmon";confidence=pinkSc>=5?"high":"medium";tip="Smallest Pacific salmon. Use small pink or orange lures.";}
          else if(sockeyeSc===salmonMax){species="Sockeye Salmon";confidence=sockeyeSc>=5?"high":"medium";tip="Classic salmon flavor. Use small flashy lures or flies near lake outlets.";}
          else{species="Atlantic Salmon";confidence=atlanticSc>=5?"high":"medium";tip="Handle carefully — protected in many eastern Canadian rivers. Use flies or small spoons.";}
        } else if(charSc>=3 && charSc===Math.max(rbSc,btSc,brkSc,ltSc,charSc)){
          species="Arctic Char"; confidence=charSc>=7?"high":charSc>=4?"medium":"low";
          tip="Use small bright spoons or spinners. Arctic Char are found in the far north — Nunavut, NWT, northern Labrador and Yukon.";
        } else if(troutMax>=2){
          if(rbSc===troutMax){species="Rainbow Trout";confidence=rbSc>=5?"high":rbSc>=2?"medium":"low";tip="Use spinners, spoons or dry flies near structure in clear cold water. Known for powerful jumps.";}
          else if(btSc===troutMax){species="Brown Trout";confidence=btSc>=4?"high":btSc>=2?"medium":"low";tip="Fish evening hatches near undercut banks. Elusive and wary.";}
          else if(brkSc===troutMax){species="Brook Trout";confidence=brkSc>=5?"high":brkSc>=3?"medium":"low";tip="Use small spinners, dry flies or worms in cold clear streams and beaver ponds.";}
          else{species="Lake Trout";confidence=ltSc>=5?"high":ltSc>=2?"medium":"low";tip="Troll deep with large spoons in summer, or jig over deep rocky structure.";}
        } else {
          species="Rainbow Trout"; confidence="low";
          tip="Use spinners or flies near structure in clear cold water.";
        }

      // ── 3. Yellow Perch — check before walleye/sauger ─────────
      } else if(q.Q_perch_bars && (q.Q_perch_orange_fins || q.Q_perch_small || q.Q_perch_two_dorsals)){
        species="Yellow Perch"; confidence="high";
        tip="Use small jigs or live minnows along weed edges. Excellent table fare — schools move often, stay mobile.";

      } else if(q.Q_perch_bars){
        species="Yellow Perch"; confidence="medium";
        tip="Use small jigs or live minnows along weed edges and bottom structure.";

      // ── 4. Walleye / Sauger ───────────────────────────────────
      } else if(q.Q_walleye_tip && !q.Q_oval_spots && !q.Q_duckbill){
        species="Walleye"; confidence="high";
        tip="Fish at dawn and dusk along rocky points. Jigs tipped with minnows are deadly year-round.";
      } else if(q.Q_walleye_eye && q.Q_two_dorsals && q.Q_elongated){
        species="Walleye"; confidence="high";
        tip="Target rocky shoals at low light with jigs or live bait rigs.";
      } else if(q.Q_sauger_spots && q.Q_two_dorsals){
        species="Sauger"; confidence="high";
        tip="Fish deep river channels and current seams with small jigs tipped with minnows.";
      } else if(q.Q_two_dorsals && q.Q_walleye_size && !q.Q_perch_bars){
        species="Walleye"; confidence="medium";
        tip="Target rocky shoals at low light with jigs or live bait rigs.";

      // ── 5. Pike / Muskie / Tiger Muskie ─────────────────────
      } else if(q.Q_duckbill && (q.Q_tiger_bars || q.Q_tiger_mixed || q.Q_tiger_irregular)){
        // Tiger Muskie — check before pike/muskie since it can show both patterns
        species="Tiger Muskie"; confidence="high";
        tip="Rare hybrid of Northern Pike x Muskellunge. Use large flashy lures — bucktails, glide baits or big spoons. Work the figure-8 at the boat. One of the rarest and most sought-after catches in Canada.";
      } else if(q.Q_oval_spots && q.Q_duckbill && !q.Q_dark_on_light){
        species="Northern Pike"; confidence="high";
        tip="Cast large spoons or bucktail spinners near weed edges at first light.";
      } else if(q.Q_dark_on_light && q.Q_duckbill && !q.Q_oval_spots){
        species="Muskellunge"; confidence="high";
        tip="Use large glide baits, double cowgirls or bucktails. Always work the figure-8 at the boat on every retrieve.";
      } else if(q.Q_duckbill && q.Q_dark_on_light && q.Q_oval_spots){
        // Has BOTH spot types — likely Tiger Muskie
        species="Tiger Muskie"; confidence="medium";
        tip="Tiger Muskie — hybrid of Pike and Muskellunge. Extremely rare. Use large flashy lures and work the figure-8.";
      } else if(q.Q_oval_spots && q.Q_duckbill){
        species="Northern Pike"; confidence="medium";
        tip="Cast large spoons or bucktail spinners near weed edges.";
      } else if(q.Q_oval_spots){
        species="Northern Pike"; confidence="medium";
        tip="Target weed edges with spoons and inline spinners.";
      } else if(q.Q_duckbill && q.Q_elongated){
        species="Northern Pike"; confidence="medium";
        tip="Cast large spoons near weed edges early morning.";
      } else if(q.Q_muskie_size && !q.Q_oval_spots){
        species="Muskellunge"; confidence="medium";
        tip="Use large glide baits or bucktails. Always work the figure-8 at the boat.";

      // ── 6. Bass — very specific questions now ────────────────
      } else if(q.Q_rock_red_eye && q.Q_rock_chunky && (q.Q_rock_mottled || q.Q_rock_black_dot)){
        species="Rock Bass"; confidence="high";
        tip="Use small jigs, soft plastics or live crayfish near rocky shallow areas and weed edges.";
      } else if(q.Q_rock_red_eye && q.Q_rock_mottled){
        species="Rock Bass"; confidence="medium";
        tip="Target shallow rocky areas and dock edges with small jigs or crayfish.";
      } else if(q.Q_lm_mouth_past_eye && (q.Q_lm_lateral_stripe || q.Q_lm_body)){
        species="Largemouth Bass"; confidence="high";
        tip="Work topwater lures and soft plastics near weed edges, docks, and fallen timber.";
      } else if(q.Q_sm_vertical_bars && q.Q_sm_bronze && q.Q_sm_jaw){
        species="Smallmouth Bass"; confidence="high";
        tip="Use tube jigs, drop shot or ned rigs on rocky points and current seams.";
      } else if(q.Q_sm_vertical_bars && q.Q_sm_red_eye){
        species="Smallmouth Bass"; confidence="high";
        tip="Use tube jigs or drop shot rigs near rocky structure and river current.";
      } else if(q.Q_spot_spots_row && q.Q_spot_jaw_mid && q.Q_spot_green){
        species="Spotted Bass"; confidence="high";
        tip="Use small jigs and soft plastics near rocky bottoms and current breaks.";
      } else if(q.Q_sm_vertical_bars && !q.Q_sm_red_eye){
        species="Smallmouth Bass"; confidence="medium";
        tip="Use tube jigs or drop shot rigs near rocky structure.";
      } else if(q.Q_lm_mouth_past_eye){
        species="Largemouth Bass"; confidence="medium";
        tip="Target weed edges and structure with jigs and soft plastics.";
      } else if(q.Q_sm_bronze || q.Q_sm_jaw){
        species="Smallmouth Bass"; confidence="medium";
        tip="Use tube jigs on rocky points and current seams.";
      } else if(q.Q_lm_body && q.Q_lm_lateral_stripe){
        species="Largemouth Bass"; confidence="medium";
        tip="Work topwater lures near weed edges at dawn and dusk.";

      } else {
        species="Unknown"; confidence="low";
        tip="Try a clearer well-lit photo with the full fish visible against a plain background.";
      }

      // Weight table
      const lenStr=String(q.Q_length_est||"20");
      const lenNum=parseInt((lenStr.match(/(\d+)/)||["20"])[0]);
      const wt={
        "Lake Sturgeon":   l=>l<24?"2-5 lbs":l<36?"5-15 lbs":l<48?"15-40 lbs":"40-100+ lbs",
        "Chinook Salmon":  l=>l<24?"5-12 lbs":l<30?"12-20 lbs":l<36?"20-30 lbs":"30-60+ lbs",
        "Coho Salmon":     l=>l<20?"3-6 lbs":l<26?"6-10 lbs":"10-15 lbs",
        "Chum Salmon":     l=>l<24?"5-10 lbs":l<30?"10-15 lbs":"15-20 lbs",
        "Pink Salmon":     l=>l<16?"1-2 lbs":l<20?"2-4 lbs":"4-6 lbs",
        "Sockeye Salmon":  l=>l<20?"4-6 lbs":l<24?"6-8 lbs":"8-12 lbs",
        "Atlantic Salmon": l=>l<24?"4-8 lbs":l<30?"8-14 lbs":"14-25 lbs",
        "Walleye":         l=>l<16?"0.5-1.5 lbs":l<20?"1.5-3 lbs":l<24?"3-5 lbs":l<28?"5-8 lbs":"8-12 lbs",
        "Sauger":          l=>l<14?"0.5-1 lb":l<18?"1-2 lbs":"2-4 lbs",
        "Yellow Perch":    l=>l<7?"0.1-0.3 lb":l<9?"0.3-0.6 lb":l<11?"0.6-1 lb":"1-2 lbs",
        "Northern Pike":   l=>l<20?"1-3 lbs":l<28?"3-6 lbs":l<34?"6-12 lbs":l<40?"12-20 lbs":"20-35 lbs",
        "Muskellunge":     l=>l<28?"3-8 lbs":l<34?"8-14 lbs":l<40?"14-22 lbs":"22-50 lbs",
        "Tiger Muskie":    l=>l<28?"3-8 lbs":l<34?"8-14 lbs":l<40?"14-22 lbs":"22-50 lbs",
        "Freshwater Drum": l=>l<12?"0.5-1 lb":l<16?"1-3 lbs":l<20?"3-6 lbs":l<24?"6-10 lbs":"10-20 lbs",
        "Largemouth Bass": l=>l<10?"0.5-1 lb":l<14?"1-2 lbs":l<18?"2-4 lbs":l<22?"4-6 lbs":"6-12 lbs",
        "Smallmouth Bass": l=>l<10?"0.5-1 lb":l<14?"1-2 lbs":l<18?"2-3 lbs":"3-6 lbs",
        "Rock Bass":       l=>l<6?"0.1-0.3 lb":l<8?"0.3-0.5 lb":l<10?"0.5-0.8 lb":"0.8-1.5 lbs",
        "Spotted Bass":    l=>l<10?"0.5-1 lb":l<14?"1-2 lbs":l<18?"2-3 lbs":"3-5 lbs",
        "Rainbow Trout":   l=>l<12?"0.5-1 lb":l<16?"1-2 lbs":l<20?"2-4 lbs":l<24?"4-7 lbs":"7-14 lbs",
        "Brown Trout":     l=>l<12?"0.5-1 lb":l<16?"1-2 lbs":l<20?"2-4 lbs":l<24?"4-8 lbs":"8-20 lbs",
        "Brook Trout":     l=>l<8?"0.2-0.5 lb":l<12?"0.5-1 lb":l<16?"1-2 lbs":"2-5 lbs",
        "Lake Trout":      l=>l<16?"1-2 lbs":l<22?"2-5 lbs":l<28?"5-10 lbs":l<34?"10-18 lbs":"18-40 lbs",
        "Arctic Char":     l=>l<12?"0.5-1 lb":l<16?"1-2 lbs":l<22?"2-5 lbs":l<28?"5-12 lbs":"12-20 lbs",
        "Lake Whitefish":  l=>l<12?"0.5-1 lb":l<16?"1-2 lbs":l<20?"2-4 lbs":"4-8 lbs",
        "Arctic Grayling": l=>l<10?"0.3-0.6 lb":l<14?"0.6-1.5 lbs":l<18?"1.5-3 lbs":"3-5 lbs",
        "Channel Catfish": l=>l<12?"0.5-1 lb":l<18?"1-3 lbs":l<24?"3-7 lbs":l<30?"7-14 lbs":"14-30 lbs",
        "Common Carp":     l=>l<16?"2-4 lbs":l<22?"4-8 lbs":l<28?"8-15 lbs":"15-40 lbs",
        "Longnose Gar":    l=>l<24?"1-2 lbs":l<36?"2-5 lbs":"5-10 lbs",
        "Bowfin":          l=>l<16?"1-2 lbs":l<22?"2-5 lbs":"5-12 lbs",
        "Burbot":          l=>l<14?"0.5-1 lb":l<20?"1-3 lbs":l<26?"3-6 lbs":"6-15 lbs",
      };
      const estWeight=wt[species]?wt[species](lenNum):"2-4 lbs";

      // Observations
      const flags=[
        q.Q_sturgeon?"✅ Scutes+barbels (Sturgeon)":"",
        q.Q_gar?"✅ Long needle beak+ganoid scales (Gar)":"",
        q.Q_catfish?"✅ Barbels+smooth skin (Catfish)":"",
        q.Q_carp?"✅ Golden scales+rubbery mouth (Carp)":"",
        q.Q_burbot?"✅ Eel-like+chin barbel+two dorsals (Burbot)":"",
        q.Q_bowfin?"✅ Long dorsal+eyespot (Bowfin)":"",
        q.Q_drum?"✅ Deep humped body+silver (Drum)":"",
        q.Q_adipose?"Adipose fin present (trout/salmon/char)":"",
        q.Q_grayling_dorsal?"✅ ENORMOUS SAIL DORSAL FIN (Grayling)":"",
        q.Q_grayling_purple?"✅ Purple/violet dorsal (Grayling)":"",
        q.Q_chinook_gums?"✅ BLACK GUMS (Chinook)":"",
        q.Q_coho_white_gums?"✅ Black mouth+WHITE gums (Coho)":"",
        q.Q_chum_calico?"✅ Calico banding (Chum)":"",
        q.Q_pink_hump?"✅ HUMP on back (Pink)":"",
        q.Q_sockeye_red?"✅ Bright RED body (Sockeye)":"",
        q.Q_atlantic_x_spots?"✅ X-shaped spots (Atlantic)":"",
        q.Q_rb_stripe?"✅ Pink lateral stripe (Rainbow)":"",
        q.Q_bt_red_spots?"✅ Red/orange spots (Brown)":"",
        q.Q_brk_blue_halos?"✅ Spots with BLUE halos (Brook)":"",
        q.Q_brk_worm?"✅ Worm markings on back (Brook)":"",
        q.Q_lt_v_tail?"✅ Deep V-tail (Lake Trout)":"",
        q.Q_lt_cream_spots?"Cream/pale spots (Lake Trout)":"",
        q.Q_char_pale_spots?"✅ PALE/PINK spots (Arctic Char)":"",
        q.Q_char_belly?"✅ Orange/red belly (Arctic Char)":"",
        q.Q_walleye_tip?"✅ White tail tip (Walleye)":"",
        q.Q_walleye_eye?"Glassy pearlescent eye (Walleye)":"",
        q.Q_sauger_spots?"✅ Spotted spiny dorsal (Sauger)":"",
        q.Q_perch_bars?"✅ Dark vertical bars on YELLOW body (Perch)":"",
        q.Q_perch_orange_fins?"Orange lower fins (Perch)":"",
        q.Q_tiger_bars?"✅ TIGER STRIPE vertical bars":"",
        q.Q_tiger_mixed?"✅ Mixed spots+bars (Tiger Muskie)":"",
        q.Q_oval_spots?"Cream oval spots on dark green (Pike)":"",
        q.Q_dark_on_light?"Dark marks on light background (Muskie)":"",
        q.Q_duckbill?"Long duck-bill snout (Pike/Muskie family)":"",
        q.Q_lm_mouth_past_eye?"✅ Mouth extends PAST eye (Largemouth)":"",
        q.Q_lm_lateral_stripe?"Dark lateral stripe (Largemouth)":"",
        q.Q_sm_vertical_bars?"Vertical bars (Smallmouth)":"",
        q.Q_sm_bronze?"Bronze body (Smallmouth)":"",
        q.Q_sm_red_eye?"✅ Red eye (Smallmouth/Rock Bass)":"",
        q.Q_rock_red_eye?"✅ Bright red eye (Rock Bass)":"",
        q.Q_rock_chunky?"Very chunky body (Rock Bass)":"",
        q.Q_rock_mottled?"Reddish-brown mottled (Rock Bass)":"",
        q.Q_spot_spots_row?"Spots along lower sides (Spotted Bass)":"",
      ].filter(Boolean).join(" · ");

      setResult({
        species, confidence,
        estimatedWeight: estWeight,
        estimatedLength: q.Q_length_est?q.Q_length_est+" inches":"—",
        markings: q.Q_key_feature||"—",
        observations: flags||"No distinctive features flagged",
        tip
      });

    }catch(e){
      console.error("Fish ID error:",e);
      setResult({
        species:"Could not identify", confidence:"low",
        estimatedWeight:"—", estimatedLength:"—",
        markings: e.message||"Analysis failed",
        tip:"Try a clear well-lit photo with the full fish visible against a plain background."
      });
    }
    setLoading(false);
  }

  function saveToLog(){
    if(!result||!result.species||result.species==="Could not identify"||result.species==="Unknown") return;

    // Build the catch with all AI-detected details
    const weightNum = parseFloat((result.estimatedWeight||"").match(/[\d.]+/)?.[0])||0;
    const lengthNum = parseFloat((result.estimatedLength||"").match(/[\d.]+/)?.[0])||0;
    const today = new Date().toISOString().slice(0,10);

    const newCatch={
      id: user.id+"_"+Date.now(),
      uid: user.id,
      species:   result.species,
      weight:    weightNum,
      length:    lengthNum,
      date:      today,
      time:      new Date().toLocaleTimeString("en-CA",{hour:"2-digit",minute:"2-digit",hour12:false}),
      province:  user.province||"MB",
      provi:     user.province||"MB",
      location:  PROVINCE_LOCATIONS[user.province||"MB"]?.[0]||"",
      lake:      "",
      bait:      "",
      weather:   "",
      water:     "",
      notes:     `AI Identified: ${result.species}. ${result.markings||""}${result.tip?" Tip: "+result.tip:""}`.slice(0,300),
      gear:      "",
      depth:     "",
      airTemp:   "",
      waterTemp: "",
      windSpeed: "",
      pressure:  "",
      moonPhase: "",
      cloudCover:"",
      photo:     img,
      kept:      false,
      aiIdentified: true,
    };

    if(!DB.catches[user.id]) DB.catches[user.id]=[];
    DB.catches[user.id]=[newCatch,...DB.catches[user.id]];

    // Update coins
    const idx=DB.users.findIndex(u=>u.id===user.id);
    let earned=5;
    if(isTrophy(newCatch)) earned+=20;
    if(SPECIES[newCatch.species]?.rare) earned+=15;
    if(newCatch.photo) earned+=5;
    DB.users[idx].coins=(DB.users[idx].coins||0)+earned;

    // Check achievements
    const newCatches=[...DB.catches[user.id]];
    ACHIEVEMENTS.forEach(ach=>{
      if((DB.users[idx].achievements||[]).includes(ach.id)) return;
      if(ach.check(newCatches,DB.users[idx])){
        DB.users[idx].achievements=[...(DB.users[idx].achievements||[]),ach.id];
        DB.users[idx].coins+=ach.coins;
        if(onAchievement) onAchievement(ach);
      }
    });

    // Push updated catches to parent state so Catch Log shows it immediately
    if(setCatches) setCatches([...DB.catches[user.id]]);
    setUser({...DB.users[idx]});
    setSaved(true);
    scheduleSave(DB.users[idx]);
  }

  const specInfo = result?.species ? SPECIES[result.species] : null;
  const confColor = result?.confidence==="high"?T.accentD:result?.confidence==="medium"?T.accentC:T.muted;

  return(
    <div style={{maxWidth:600,margin:"0 auto",padding:"20px 16px"}}>
      <div style={{marginBottom:20}}>
        <div style={{color:T.accent,fontWeight:900,fontSize:22,marginBottom:4}}>🤖 AI Fish Identification</div>
        <div style={{color:T.muted,fontSize:13}}>Upload a photo of your catch and our AI will identify the species, estimate size, and give you fishing tips.</div>
      </div>

      {/* Upload area */}
      <div onClick={()=>fileRef.current.click()}
        style={{border:`2px dashed ${img?T.accentD:T.border}`,borderRadius:16,padding:img?"0":"40px 20px",
          textAlign:"center",cursor:"pointer",marginBottom:16,overflow:"hidden",position:"relative",
          background:img?"#000":T.card,transition:"all .2s"}}>
        {img
          ? <img src={img} alt="fish" style={{width:"100%",maxHeight:340,objectFit:"contain",display:"block"}}/>
          : <>
              <div style={{fontSize:48,marginBottom:12}}>📷</div>
              <div style={{color:T.text,fontWeight:700,fontSize:15,marginBottom:6}}>Tap to upload a photo</div>
              <div style={{color:T.muted,fontSize:12}}>JPG, PNG — photo of your catch</div>
            </>
        }
        {img&&<div style={{position:"absolute",top:8,right:8,background:"rgba(0,0,0,.6)",color:"#fff",
          fontSize:11,padding:"4px 10px",borderRadius:8,cursor:"pointer"}}
          onClick={e=>{e.stopPropagation();setImg(null);setResult(null);}}>✕ Clear</div>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handlePhoto}/>

      {img&&!loading&&!result&&(
        <button onClick={analyse}
          style={{width:"100%",background:`linear-gradient(135deg,${T.accentE},#7733cc)`,color:"#fff",
            border:"none",borderRadius:12,padding:"14px",fontSize:16,fontWeight:800,cursor:"pointer",marginBottom:16}}>
          🔍 Identify Fish
        </button>
      )}

      {loading&&(
        <div style={{textAlign:"center",padding:"30px 0",color:T.muted}}>
          <div style={{fontSize:36,marginBottom:10,animation:"spin 1s linear infinite",display:"inline-block"}}>⟳</div>
          <div style={{fontWeight:700,color:T.accent}}>Analysing your catch…</div>
          <div style={{fontSize:12,marginTop:4}}>Examining body shape, coloring, fins, and markings</div>
        </div>
      )}

      {result&&(
        <div style={{background:T.card,borderRadius:16,overflow:"hidden",border:`1px solid ${T.border}`,marginBottom:16}}>
          {/* Header */}
          <div style={{background:`linear-gradient(135deg,${T.accentE}22,${T.bg})`,padding:"20px 20px 14px",borderBottom:`1px solid ${T.border}`}}>
            <div style={{display:"flex",alignItems:"flex-start",gap:14}}>
              {specInfo&&<FishSVG species={result.species} size={72}/>}
              <div style={{flex:1}}>
                <div style={{color:specInfo?.color||T.accentE,fontWeight:900,fontSize:24,marginBottom:2}}>{result.species}</div>
                <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                  <span style={{background:confColor+"22",color:confColor,fontSize:11,fontWeight:700,
                    padding:"3px 10px",borderRadius:8,border:`1px solid ${confColor}44`}}>
                    {result.confidence==="high"?"✅ High Confidence":result.confidence==="medium"?"⚠️ Medium Confidence":"❓ Low Confidence"}
                  </span>
                  {specInfo?.rare&&<span style={{background:"#ff444422",color:"#ff6666",fontSize:10,fontWeight:700,padding:"3px 8px",borderRadius:6}}>⭐ RARE</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:1,background:T.border}}>
            {[["⚖️ Est. Weight",result.estimatedWeight],["📏 Est. Length",result.estimatedLength]].map(([k,v])=>(
              <div key={k} style={{background:T.card,padding:"12px 16px"}}>
                <div style={{color:T.muted,fontSize:10,marginBottom:3}}>{k}</div>
                <div style={{color:T.text,fontWeight:700,fontSize:15}}>{v||"—"}</div>
              </div>
            ))}
          </div>

          {/* Details */}
          <div style={{padding:"14px 20px"}}>
            {result.markings&&result.markings!=="—"&&(
              <div style={{marginBottom:12}}>
                <div style={{color:T.muted,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:4}}>What the AI Saw</div>
                <div style={{color:T.text,fontSize:13,fontStyle:"italic"}}>"{result.markings}"</div>
              </div>
            )}
            {result.observations&&(
              <div style={{marginBottom:12,background:T.bg,borderRadius:10,padding:"10px 14px"}}>
                <div style={{color:T.muted,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>👁️ Feature Detection</div>
                <div style={{color:T.dim,fontSize:11,lineHeight:1.7}}>{result.observations||"No features flagged"}</div>
              </div>
            )}
            {result.tip&&(
              <div style={{background:`${T.accentD}11`,borderRadius:10,padding:"10px 14px",marginBottom:12,border:`1px solid ${T.accentD}33`}}>
                <div style={{color:T.muted,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:4}}>💡 Fishing Tip</div>
                <div style={{color:T.text,fontSize:13}}>{result.tip}</div>
              </div>
            )}
            {specInfo?.description&&(
              <div style={{color:T.muted,fontSize:12,lineHeight:1.6,marginBottom:12}}>{specInfo.description}</div>
            )}

            {/* Bag limit for user's province */}
            {result.species&&result.species!=="Could not identify"&&result.species!=="Unknown"&&(()=>{
              const prov=user.province||"MB";
              const bl=BAG_LIMITS[prov];
              const limit=bl?.limits.find(l=>l.species===result.species||result.species.includes(l.species.split(" ")[0]));
              if(!limit) return null;
              return(
                <div style={{background:"rgba(6,255,165,.08)",borderRadius:10,padding:"10px 14px",border:`1px solid rgba(6,255,165,.2)`}}>
                  <div style={{color:T.accentD,fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>
                    📋 {bl.name} Bag Limit
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
                    <div>
                      <div style={{color:T.muted,fontSize:10}}>Sport Licence</div>
                      <div style={{color:T.text,fontWeight:700,fontSize:13}}>{limit.sport}</div>
                    </div>
                    <div>
                      <div style={{color:T.muted,fontSize:10}}>Conservation</div>
                      <div style={{color:T.text,fontWeight:700,fontSize:13}}>{limit.conservation}</div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Actions */}
          <div style={{padding:"0 20px 20px",display:"flex",gap:10}}>
            {!saved?(
              <button onClick={()=>{saveToLog();}}
                style={{flex:1,background:`linear-gradient(135deg,${T.accentD},${T.accent})`,color:"#000",
                  border:"none",borderRadius:10,padding:"11px",fontWeight:800,fontSize:13,cursor:"pointer"}}>
                + Add to Catch Log
              </button>
            ):(
              <div style={{display:"flex",flexDirection:"column",gap:8,flex:1}}>
                <div style={{background:"rgba(6,255,165,.12)",color:T.accentD,border:`1px solid ${T.accentD}44`,
                  borderRadius:10,padding:"11px",fontWeight:700,fontSize:13,textAlign:"center"}}>
                  ✅ Saved! Fill in more details in Catch Log
                </div>
                <button onClick={()=>setNav&&setNav("log")}
                  style={{background:T.accent,color:"#000",border:"none",borderRadius:10,
                    padding:"10px",fontWeight:800,fontSize:13,cursor:"pointer"}}>
                  📋 Go to Catch Log →
                </button>
              </div>
            )}
            <button onClick={()=>{setImg(null);setResult(null);setSaved(false);}}
              style={{background:T.card,color:T.muted,border:`1px solid ${T.border}`,borderRadius:10,
                padding:"11px 16px",fontWeight:600,fontSize:13,cursor:"pointer"}}>
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Tips */}
      {!result&&!loading&&(
        <div style={{background:T.card,borderRadius:12,padding:"14px 16px",border:`1px solid ${T.border}`}}>
          <div style={{color:T.text,fontWeight:700,fontSize:13,marginBottom:10}}>📸 Tips for best results</div>
          {["Hold the fish horizontally with good natural lighting","Make sure the full body is visible including the tail","Clear water from the fish so markings are visible","Avoid blurry or heavily shadowed photos"].map((t,i)=>(
            <div key={i} style={{color:T.muted,fontSize:12,padding:"4px 0",borderBottom:`1px solid ${T.border}`,lineHeight:1.5}}>
              {["🌞","📐","💧","🎯"][i]} {t}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AIFishRecognition({onResult, onClose}){
  const[img,setImg]=useState(null);
  const[loading,setLoading]=useState(false);
  const[result,setResult]=useState(null);
  const fileRef=useRef();

  function handlePhoto(e){
    const file=e.target.files[0];
    if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>setImg(ev.target.result);
    reader.readAsDataURL(file);
  }

  async function analyse(){
    if(!img)return;
    setLoading(true);setResult(null);
    try{
      const resized=await new Promise(resolve=>{
        const canvas=document.createElement("canvas");
        const image=new Image();
        image.onload=()=>{
          const max=1000;
          let w=image.width,h=image.height;
          if(w>max||h>max){const r=Math.min(max/w,max/h);w=Math.round(w*r);h=Math.round(h*r);}
          canvas.width=w;canvas.height=h;
          canvas.getContext("2d").drawImage(image,0,0,w,h);
          resolve(canvas.toDataURL("image/jpeg",0.85));
        };
        image.src=img;
      });
      const base64=resized.split(",")[1];

      const resp=await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json","anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:900,
          messages:[{role:"user",content:[
            {type:"image",source:{type:"base64",media_type:"image/jpeg",data:base64}},
            {type:"text",text:`Look at the fish in this photo and answer these yes/no questions about physical features you can actually see. Be precise.

UNIQUE SHAPE IDENTIFIERS (check these first):
Q1_sturgeon: Does the fish have BONY PLATES or SCUTES (hard armour-like ridges) running along its back and sides, a long pointed snout like a paddle or beak, and barbels (whisker-like appendages) hanging under the snout? (Lake Sturgeon)
Q2_gar: Does the fish have an extremely long narrow beak-like jaw full of teeth, and a long cylindrical body covered in hard diamond-shaped scales?
Q3_bowfin: Does the fish have a very long dorsal fin running most of the length of the back, a rounded tail, and dark olive coloring with an eyespot near the tail?
Q4_catfish: Does the fish have whisker-like barbels around the mouth, smooth scaleless skin, and a broad flat head?
Q5_carp: Does the fish have large golden-brown scales, a downward-pointing rubbery mouth, and a chunky deep body?

BODY SHAPE:
Q6_deep: Is the body deep and rounded/oval with a noticeably humped or arched back?
Q7_elongated: Is the body long and slender/torpedo-shaped?
Q8_very_elongated: Is the body extremely long and slender — much longer than it is tall?

MOUTH AND HEAD:
Q9_drum_mouth: Is the mouth small and positioned LOW on the face, pointing slightly downward, on a deep-bodied fish?
Q10_bass_mouth: Does it have a very large bass-style mouth that extends past the eye?
Q11_duck_bill: Is the snout very long and flat like a duck bill — longer than half the head?

COLORING AND MARKINGS:
Q12_silver_grey: Is the fish overall silvery-grey or pewter with no distinct spots or stripes?
Q13_olive_gold: Is the fish olive-green or gold/brassy with mottled pattern?
Q14_oval_spots: Are there cream or yellow oval spots on a dark green body?
Q15_white_tail_tip: Is there a white tip on the BOTTOM lobe of the tail fin?
Q16_dark_bars: Are there distinct dark vertical bars on the sides?
Q17_adipose_fin: Is there a small fleshy adipose fin between the dorsal and tail?
Q18_spiny_dorsal: Are there two separate dorsal fins — one spiny, one soft?
Q19_long_snout: Is the snout very long, flat, and duck-bill shaped (pike/muskie)?

SIZE:
Q20_length: Estimate the fish length in inches.
Q21_feature: In one sentence, what is the single most distinctive visual feature of this fish?

Respond ONLY with raw JSON no markdown:
{"q1_sturgeon":false,"q2_gar":false,"q3_bowfin":false,"q4_catfish":false,"q5_carp":false,"q6_deep":false,"q7_elongated":false,"q8_very_elongated":false,"q9_drum_mouth":false,"q10_bass_mouth":false,"q11_duck_bill":false,"q12_silver_grey":false,"q13_olive_gold":false,"q14_oval_spots":false,"q15_white_tail_tip":false,"q16_dark_bars":false,"q17_adipose_fin":false,"q18_spiny_dorsal":false,"q19_long_snout":false,"q20_length":"18-22","q21_feature":"description"}`}
          ]}]
        })
      });

      if(!resp.ok){
        const err=await resp.json().catch(()=>({}));
        throw new Error(err?.error?.message||"API error "+resp.status);
      }
      const data=await resp.json();
      const rawText=(data.content||[]).find(b=>b.type==="text")?.text||"";
      if(!rawText) throw new Error("No response from API");
      const jsonMatch=rawText.match(/{[\s\S]*}/);if(!jsonMatch)throw new Error("No JSON in response");
      const q=JSON.parse(jsonMatch[0]);

      // DETERMINISTIC CLASSIFICATION — unique shapes first, then body shape rules
      let species="Unknown", confidence="medium", tip="";

      if(q.q1_sturgeon){
        species="Lake Sturgeon"; confidence="high";
        tip="Use bottom rigs with nightcrawlers, leeches, or crawfish along river channels. Handle carefully and release quickly — they are protected in most of Canada.";

      } else if(q.q2_gar){
        species="Longnose Gar"; confidence="high";
        tip="Use rope lures that tangle in their teeth, or live bait near the surface in warm shallow bays.";

      } else if(q.q4_catfish){
        species="Channel Catfish"; confidence="high";
        tip="Fish after dark with stink bait, cut bait, or chicken liver on the bottom near river bends.";

      } else if(q.q5_carp){
        species="Common Carp"; confidence="high";
        tip="Use boilies, corn, or bread dough on a hair rig near feeding areas with silt bottom.";

      } else if(q.q3_bowfin){
        species="Bowfin"; confidence="high";
        tip="Use live bait or large spinners near weedy, muddy-bottomed areas. Bowfin are aggressive ambush predators.";

      } else if(q.q6_deep && q.q9_drum_mouth && q.q12_silver_grey && !q.q10_bass_mouth){
        species="Freshwater Drum"; confidence="high";
        tip="Fish near bottom with crawfish or nightcrawlers in river currents and lake shallows.";

      } else if(q.q6_deep && q.q10_bass_mouth){
        species="Largemouth Bass"; confidence="high";
        tip="Work topwater lures near weed edges at dawn and dusk.";

      } else if(q.q15_white_tail_tip && q.q7_elongated && !q.q14_oval_spots && !q.q19_long_snout){
        species="Walleye"; confidence="high";
        tip="Fish at dawn/dusk along rocky points with jigs tipped with minnows.";

      } else if(q.q14_oval_spots && q.q19_long_snout){
        species="Northern Pike"; confidence="high";
        tip="Cast large spoons or bucktail spinners near weed edges at first light.";

      } else if(q.q16_dark_bars && !q.q14_oval_spots && q.q6_deep){
        species="Yellow Perch"; confidence="high";
        tip="Use small jigs or live minnows along weed edges and bottom structure.";

      } else if(q.q17_adipose_fin){
        species="Rainbow Trout"; confidence="medium";
        tip="Use spinners or flies near structure in clear cold water.";

      } else if(q.q13_olive_gold && !q.q14_oval_spots && q.q7_elongated){
        species="Walleye"; confidence="medium";
        tip="Try jigging with minnows along river breaks and rocky structure.";

      } else if(q.q6_deep && q.q12_silver_grey){
        species="Freshwater Drum"; confidence="medium";
        tip="Use bottom rigs with crawfish, mussels or cut bait.";

      } else if(q.q14_oval_spots){
        species="Northern Pike"; confidence="medium";
        tip="Target weed edges with spoons and inline spinners.";

      } else if(q.q8_very_elongated && q.q19_long_snout){
        species="Northern Pike"; confidence="medium";
        tip="Cast large spoons near weed edges.";

      } else {
        species="Walleye"; confidence="low";
        tip="Check local regulations for size and bag limits.";
      }

      const lenStr=q.q20_length?String(q.q20_length):"20";
      const lenMatch=lenStr.match(/(\d+)/);
      const estLen=lenMatch?parseInt(lenMatch[1]):20;
      const wt={
        "Lake Sturgeon":    l=>l<24?"2-5 lbs":l<36?"5-15 lbs":l<48?"15-30 lbs":"30-100+ lbs",
        "Walleye":          l=>l<18?"1-2 lbs":l<24?"2-4 lbs":l<28?"4-7 lbs":"7-10 lbs",
        "Northern Pike":    l=>l<24?"2-4 lbs":l<30?"4-7 lbs":l<36?"7-12 lbs":"12-20 lbs",
        "Muskellunge":      l=>l<30?"5-10 lbs":l<36?"10-15 lbs":"15-25 lbs",
        "Freshwater Drum":  l=>l<14?"1-2 lbs":l<18?"2-4 lbs":l<22?"4-7 lbs":"7-15 lbs",
        "Largemouth Bass":  l=>l<12?"0.5-1 lb":l<16?"1-2 lbs":l<20?"2-4 lbs":"4-8 lbs",
        "Smallmouth Bass":  l=>l<12?"0.5-1 lb":l<16?"1-2 lbs":l<20?"2-3 lbs":"3-5 lbs",
        "Yellow Perch":     l=>l<8?"0.2-0.5 lb":l<11?"0.5-1 lb":"1-2 lbs",
        "Rainbow Trout":    l=>l<14?"0.5-1 lb":l<20?"1-3 lbs":l<26?"3-6 lbs":"6-12 lbs",
        "Channel Catfish":  l=>l<14?"0.5-1 lb":l<20?"1-3 lbs":l<28?"3-8 lbs":"8-20 lbs",
        "Common Carp":      l=>l<18?"2-4 lbs":l<24?"4-8 lbs":l<30?"8-15 lbs":"15-30 lbs",
        "Longnose Gar":     l=>l<24?"1-2 lbs":l<36?"2-5 lbs":"5-10 lbs",
        "Bowfin":           l=>l<18?"1-2 lbs":l<24?"2-5 lbs":"5-12 lbs",
      };
      const estWeight=wt[species]?wt[species](estLen):"2-4 lbs";

      const obsFlags=[
        q.q1_sturgeon?"SCUTES+SNOUT+BARBELS (Sturgeon)":"",
        q.q2_gar?"LONG BEAK+SCALES (Gar)":"",
        q.q4_catfish?"BARBELS+SMOOTH SKIN (Catfish)":"",
        q.q5_carp?"LARGE SCALES+RUBBERY MOUTH (Carp)":"",
        q.q6_deep?"Deep body":"",
        q.q7_elongated?"Elongated body":"",
        q.q9_drum_mouth?"Small downward mouth":"",
        q.q10_bass_mouth?"Large bass mouth":"",
        q.q12_silver_grey?"Silver-grey":"",
        q.q13_olive_gold?"Olive-gold":"",
        q.q14_oval_spots?"Oval spots":"",
        q.q15_white_tail_tip?"WHITE TAIL TIP":"",
        q.q16_dark_bars?"Dark bars":"",
        q.q19_long_snout?"Long duck-bill snout":"",
      ].filter(Boolean).join(" | ");

      setResult({species,confidence,estimatedWeight:estWeight,
        estimatedLength:q.q20_length?q.q20_length+" inches":"—",
        markings:q.q21_feature||"—",observations:obsFlags,tip});

    }catch(e){
      console.error("Fish ID error:",e);
      setResult({species:"Could not identify",confidence:"low",estimatedWeight:"—",estimatedLength:"—",markings:e.message||"Analysis failed",tip:"Try a clear photo with the full fish visible in good light."});
    }
    setLoading(false);
  }

  return(
    <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(T.accentE,.5),borderRadius:18,padding:24,maxWidth:440,width:"100%"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{color:T.accentE,fontWeight:700,fontSize:16}}>🤖 AI Fish Recognition</div>
        <button onClick={onClose} style={{background:"none",border:"none",color:T.dim,cursor:"pointer",fontSize:18}}>✕</button>
      </div>
      <input type="file" accept="image/*" ref={fileRef} onChange={handlePhoto} style={{display:"none"}}/>
      {!img?(
        <div onClick={()=>fileRef.current.click()} style={{border:`2px dashed ${T.border}`,borderRadius:12,padding:"32px 20px",textAlign:"center",cursor:"pointer",transition:"border-color .2s"}} onMouseEnter={e=>e.currentTarget.style.borderColor=T.accentE} onMouseLeave={e=>e.currentTarget.style.borderColor=T.border}>
          <div style={{fontSize:40,marginBottom:10}}>📸</div>
          <div style={{color:T.text,fontWeight:600,fontSize:14,marginBottom:6}}>Upload a fish photo</div>
          <div style={{color:T.muted,fontSize:12}}>AI will identify the species, estimate size, and describe key markings</div>
        </div>
      ):(
        <div>
          <img src={img} alt="fish" style={{width:"100%",maxHeight:220,objectFit:"cover",borderRadius:10,marginBottom:12,border:`1px solid ${T.border}`}}/>
          {!result&&!loading&&(
            <PBtn onClick={analyse} style={{width:"100%"}}>🤖 Identify Fish</PBtn>
          )}
          {loading&&(
            <div style={{textAlign:"center",padding:"20px 0"}}>
              <div style={{fontSize:28,animation:"spin 1s linear infinite",display:"inline-block",marginBottom:8}}>⟳</div>
              <div style={{color:T.muted,fontSize:13}}>Analysing your catch…</div>
            </div>
          )}
          {result&&(
            <div style={{background:T.bg,borderRadius:12,padding:"14px 16px",marginBottom:12}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
                <div>
                  <div style={{color:SPECIES[result.species]?.color||T.accentE,fontWeight:800,fontSize:18}}>{result.species}</div>
                  <div style={{color:T.muted,fontSize:11,marginTop:2}}>
                    Confidence: <span style={{color:result.confidence==="high"?T.accentD:result.confidence==="medium"?T.accentC:T.muted,fontWeight:600}}>{result.confidence}</span>
                  </div>
                </div>
                {SPECIES[result.species]&&<FishSVG species={result.species} size={60}/>}
              </div>
              {[["⚖️ Est. Weight",result.estimatedWeight],["📏 Est. Length",result.estimatedLength],["🔍 Markings",result.markings],["👁️ AI Observed",result.observations],["💡 Tip",result.tip]].map(([k,v])=>v&&v!=="—"&&(
                <div key={k} style={{padding:"5px 0",borderBottom:`1px solid ${T.border}`}}>
                  <span style={{color:T.muted,fontSize:11}}>{k}: </span>
                  <span style={{color:T.text,fontSize:11}}>{v}</span>
                </div>
              ))}
              <div style={{display:"flex",gap:8,marginTop:12}}>
                <PBtn onClick={()=>onResult(result)} style={{flex:1,fontSize:11}}>Use This →</PBtn>
                <GBtn onClick={()=>{setImg(null);setResult(null);}} style={{flex:1,fontSize:11}}>Try Again</GBtn>
              </div>
            </div>
          )}
          {!result&&!loading&&<GBtn onClick={()=>{setImg(null);}} style={{width:"100%",marginTop:8}}>← Change Photo</GBtn>}
        </div>
      )}
    </div>
  );
}

function exportCSV(catches, username){
  const headers=["Date","Time","Species","Weight (lbs)","Length (in)","Location","Province","Bait","Weather","Water","Air Temp (°C)","Water Temp (°C)","Depth (ft)","Wind (km/h)","Pressure (hPa)","Moon Phase","Gear","Notes"];
  const rows=catches.map(c=>[
    c.date||"",c.time||"",c.species||"",c.weight||"",c.length||"",
    c.location||"",c.province||"",c.bait||"",
    (c.weather||"").replace(/[^\w\s°]/g,""),c.water||"",
    c.airTemp||"",c.waterTemp||"",c.depth||"",c.windSpeed||"",c.pressure||"",
    (c.moonPhase||"").replace(/[^\w\s]/g,""),c.gear||"",
    (c.notes||"").replace(/,/g,";"),
  ]);
  const csv=[headers,...rows].map(r=>r.map(v=>`"${v}"`).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=`ReelNorth_${username}_catches.csv`;a.click();
  URL.revokeObjectURL(url);
}

function exportTripsPDF(trips, catches, username){

  const allCatches=catches;
  let html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>ReelNorth Angler — Trip Reports</title>
  <style>
    body{font-family:Georgia,serif;max-width:800px;margin:0 auto;padding:40px;color:#1a1a2e;background:#fff}
    h1{color:#003366;border-bottom:3px solid #003366;padding-bottom:10px}
    h2{color:#003366;margin-top:32px;font-size:1.1em}
    .trip{border:1px solid #ccc;border-radius:8px;padding:20px;margin:20px 0;page-break-inside:avoid}
    .meta{color:#666;font-size:.85em;margin:4px 0}
    .stars{color:#f59e0b;font-size:1.2em}
    .catch-table{width:100%;border-collapse:collapse;margin-top:12px;font-size:.85em}
    .catch-table th{background:#003366;color:#fff;padding:6px 10px;text-align:left}
    .catch-table td{padding:5px 10px;border-bottom:1px solid #eee}
    .catch-table tr:nth-child(even) td{background:#f8f9fa}
    .summary-box{background:#f0f4ff;border-left:4px solid #003366;padding:12px;margin:12px 0;border-radius:0 6px 6px 0}
    @media print{.trip{page-break-inside:avoid}}
  </style></head><body>
  <h1>🎣 ReelNorth Angler — Trip Reports</h1>
  <p style="color:#666">Angler: <strong>${username}</strong> &nbsp;|&nbsp; Generated: ${new Date().toLocaleDateString("en-CA")} &nbsp;|&nbsp; ${trips.length} trip${trips.length!==1?"s":""}</p>`;

  trips.forEach(trip=>{
    const linked=allCatches.filter(c=>(trip.catchIds||[]).includes(c.id));
    const totalW=linked.reduce((a,c)=>a+c.weight,0).toFixed(1);
    const kept=linked.filter(c=>c.kept).length;
    const released=linked.filter(c=>c.released).length;
    const stars="★".repeat(trip.rating||0)+"☆".repeat(5-(trip.rating||0));
    html+=`<div class="trip">
      <h2>${trip.title}</h2>
      <div class="stars">${stars}</div>
      <div class="meta">📅 ${trip.date} &nbsp;|&nbsp; 📍 ${trip.location}, ${trip.province} &nbsp;|&nbsp; ⏱️ ${trip.duration}</div>
      <div class="meta">👥 ${trip.companions||"Solo"} &nbsp;|&nbsp; 🌤️ ${trip.weather||"—"} &nbsp;|&nbsp; 💧 ${trip.water||"—"}</div>
      ${trip.launchSite?`<div class="meta">🚀 Launch: ${trip.launchSite}</div>`:""}
      ${trip.boatType?`<div class="meta">🚤 Vessel: ${trip.boatType}</div>`:""}
      ${trip.totalHours?`<div class="meta">⏰ Hours on water: ${trip.totalHours}</div>`:""}
      ${trip.fuelCost?`<div class="meta">⛽ Fuel cost: $${trip.fuelCost}</div>`:""}
      ${trip.route?`<div class="meta">🗺️ Route: ${trip.route}</div>`:""}
      <div class="summary-box">
        <strong>Trip Summary:</strong> ${linked.length} catch${linked.length!==1?"es":""} · ${totalW} lbs total weight
        ${kept>0?` · ${kept} kept`:""}${released>0?` · ${released} released`:""}
      </div>
      ${trip.notes?`<p><em>"${trip.notes}"</em></p>`:""}
      ${linked.length>0?`
        <table class="catch-table">
          <tr><th>Species</th><th>Weight</th><th>Length</th><th>Bait</th><th>Time</th><th>Kept/Released</th></tr>
          ${linked.map(c=>`<tr><td>${c.species}</td><td>${c.weight} lbs</td><td>${c.length}"</td><td>${c.bait||"—"}</td><td>${c.time||"—"}</td><td>${c.kept?"Kept":c.released?"Released":"—"}</td></tr>`).join("")}
        </table>
      `:""}
    </div>`;
  });
  html+=`</body></html>`;
  const win=window.open("","_blank");
  win.document.write(html);
  win.document.close();
  setTimeout(()=>win.print(),500);
}

function exportGPX(catches, username){
  const points=catches.filter(c=>LOCATION_COORDS[c.location]).map(c=>{
    const coords=LOCATION_COORDS[c.location];
    return `  <wpt lat="${coords.lat}" lon="${coords.lng}">
    <name>${c.species} — ${c.weight}lbs</name>
    <desc>${c.date} | ${c.location} | ${c.bait||""} | ${c.notes||""}</desc>
    <time>${c.date}T${c.time||"00:00"}:00Z</time>
  </wpt>`;
  }).join("\n");
  const gpx=`<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="ReelNorth Angler" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>ReelNorth Angler — ${username}</name><time>${new Date().toISOString()}</time></metadata>
${points}
</gpx>`;
  const blob=new Blob([gpx],{type:"application/gpx+xml"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=`ReelNorth_${username}_catches.gpx`;a.click();
  URL.revokeObjectURL(url);
}

function StarRating({value, onChange}){
  const[hover,setHover]=useState(0);
  return(
    <div style={{display:"flex",gap:4}}>
      {RATINGS.map(n=>(
        <span key={n} onMouseEnter={()=>onChange&&setHover(n)} onMouseLeave={()=>onChange&&setHover(0)}
          onClick={()=>onChange&&onChange(n)}
          style={{fontSize:22,cursor:onChange?"pointer":"default",color:(hover||value)>=n?"#ffd166":"#333",transition:"color .1s"}}>★</span>
      ))}
    </div>
  );
}

function TripCard({trip, user, allCatches, onClick, onDelete}){
  const linked=allCatches.filter(c=>(trip.catchIds||[]).includes(c.id));
  const totalW=linked.reduce((a,c)=>a+c.weight,0);
  const trophies=linked.filter(isTrophy).length;
  const species=[...new Set(linked.map(c=>c.species))];
  const kept=linked.filter(c=>c.kept).length;
  const released=linked.filter(c=>c.released).length;
  return(
    <div onClick={()=>onClick(trip)} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="none"}
      style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,overflow:"hidden",cursor:"pointer",transition:"transform .15s",position:"relative"}}>
      <div style={{background:"linear-gradient(135deg,#0a1f2e,#0d2a1a)",padding:"14px 16px",borderBottom:`1px solid ${T.border}`}}>
        <div style={{color:T.accent,fontWeight:800,fontSize:15,marginBottom:3}}>{trip.title}</div>
        <div style={{color:T.muted,fontSize:11,marginBottom:4}}>{trip.date} · {trip.location} · {trip.province}</div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <StarRating value={trip.rating||0}/>
          {trip.boatType&&<span style={{color:T.dim,fontSize:10}}>🚤 {trip.boatType}</span>}
        </div>
      </div>
      <div style={{padding:"12px 16px"}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:10}}>
          {[["🎣",linked.length,"Catches"],["⚖️",totalW.toFixed(1)+" lbs","Weight"],["🏆",trophies,"Trophies"],["⏱️",trip.duration,"Duration"]].map(([icon,v,l])=>(
            <div key={l} style={{background:T.bg,borderRadius:8,padding:"7px 5px",textAlign:"center"}}>
              <div style={{fontSize:13}}>{icon}</div>
              <div style={{color:T.text,fontWeight:700,fontSize:12}}>{v}</div>
              <div style={{color:T.muted,fontSize:9}}>{l}</div>
            </div>
          ))}
        </div>
        {(kept>0||released>0)&&(
          <div style={{display:"flex",gap:8,marginBottom:8}}>
            {kept>0&&<Pill color={T.accentC} small>🐟 {kept} kept</Pill>}
            {released>0&&<Pill color={T.accentD} small>🔄 {released} released</Pill>}
          </div>
        )}
        {species.length>0&&(
          <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:8}}>
            {species.map(sp=><span key={sp} style={{background:`rgba(${rgb(SPECIES[sp]?.color||T.accent)},.12)`,color:SPECIES[sp]?.color||T.accent,border:`1px solid ${SPECIES[sp]?.color||T.accent}40`,borderRadius:20,padding:"1px 8px",fontSize:9,fontWeight:700}}>{sp}</span>)}
          </div>
        )}
        {trip.notes&&<div style={{color:T.muted,fontSize:11,fontStyle:"italic",borderTop:`1px solid ${T.border}`,paddingTop:6,marginBottom:8}}>"{trip.notes.slice(0,100)}{trip.notes.length>100?"…":""}"</div>}
        <button onClick={e=>{e.stopPropagation();onDelete(trip);}} style={{width:"100%",background:"rgba(255,107,107,.07)",border:"1px solid rgba(255,107,107,.2)",color:T.danger,borderRadius:7,padding:"4px 0",fontSize:10,cursor:"pointer",fontWeight:600}}>🗑️ Delete Trip</button>
      </div>
    </div>
  );
}

function TripDetailModal({trip, allCatches, onClose}){
  if(!trip)return null;
  const linked=allCatches.filter(c=>(trip.catchIds||[]).includes(c.id));
  const totalW=linked.reduce((a,c)=>a+c.weight,0);
  const trophies=linked.filter(isTrophy).length;
  const kept=linked.filter(c=>c.kept).length;
  const released=linked.filter(c=>c.released).length;
  const avgW=linked.length?(totalW/linked.length).toFixed(1):"—";
  const bestCatch=linked.length?linked.reduce((a,c)=>c.weight>a.weight?c:a,linked[0]):null;
  const species=[...new Set(linked.map(c=>c.species))];
  return(
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"#000d",zIndex:500,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(T.accent,.4),borderRadius:20,padding:28,maxWidth:680,width:"100%",maxHeight:"90vh",overflowY:"auto"}}>
        {/* Header */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16}}>
          <div>
            <div style={{color:T.accent,fontWeight:800,fontSize:20,marginBottom:4}}>{trip.title}</div>
            <div style={{color:T.muted,fontSize:12}}>{trip.date} · {trip.location} · {PROVINCES.find(p=>p.code===trip.province)?.name||trip.province}</div>
            <div style={{marginTop:6}}><StarRating value={trip.rating||0}/></div>
          </div>
          <button onClick={onClose} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"5px 12px",cursor:"pointer",fontSize:13}}>✕</button>
        </div>
        {/* Auto-generated summary */}
        <div style={{background:"linear-gradient(135deg,#0d1f2e,#0d2a10)",border:glowBorder(T.accentD,.3),borderRadius:12,padding:"14px 16px",marginBottom:16}}>
          <div style={{color:T.accentD,fontSize:11,fontWeight:700,letterSpacing:".08em",textTransform:"uppercase",marginBottom:6}}>📋 Auto-Generated Trip Summary</div>
          <div style={{color:T.text,fontSize:13,lineHeight:1.7}}>
            {trip.companions||"Solo"} trip to <strong>{trip.location}</strong> on {trip.date}.
            {trip.boatType&&` Fished from a ${trip.boatType}.`}
            {trip.totalHours&&` ${trip.totalHours} hours on the water.`}
            {linked.length>0&&` Landed ${linked.length} fish totalling ${totalW.toFixed(1)} lbs`}
            {bestCatch&&` — best catch was a ${bestCatch.weight} lb ${bestCatch.species}`}
            {linked.length>0&&`.`}
            {kept>0&&` Kept ${kept} fish.`}
            {released>0&&` Released ${released} fish.`}
            {species.length>1&&` Species: ${species.join(", ")}.`}
            {trip.weather&&` Conditions: ${trip.weather}${trip.water?`, ${trip.water} water`:""}.`}
            {trophies>0&&` 🏆 ${trophies} trophy fish this trip!`}
          </div>
        </div>
        {/* Details grid */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:16}}>
          {[["🎣","Catches",linked.length],["⚖️","Total Weight",totalW.toFixed(1)+" lbs"],["📊","Avg Weight",avgW+" lbs"],["⏱️","Duration",trip.duration]].map(([icon,l,v])=>(
            <Card key={l} style={{textAlign:"center",padding:"10px 8px"}}>
              <div style={{fontSize:18,marginBottom:4}}>{icon}</div>
              <div style={{color:T.text,fontWeight:700,fontSize:14}}>{v}</div>
              <div style={{color:T.muted,fontSize:10}}>{l}</div>
            </Card>
          ))}
        </div>
        {/* Meta info */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16}}>
          {[
            ["👥 Companions",trip.companions||"Solo"],
            ["🌤️ Weather",trip.weather||"—"],
            ["💧 Water",trip.water||"—"],
            ["📍 Location",trip.location],
            trip.launchSite&&["🚀 Launch Site",trip.launchSite],
            trip.boatType&&["🚤 Vessel",trip.boatType],
            trip.totalHours&&["⏰ Hours",trip.totalHours+"h"],
            trip.fuelCost&&["⛽ Fuel Cost","$"+trip.fuelCost],
            trip.route&&["🗺️ Route",trip.route],
          ].filter(Boolean).map(([l,v])=>(
            <div key={l} style={{background:T.bg,borderRadius:8,padding:"9px 12px"}}>
              <div style={{color:T.muted,fontSize:10,marginBottom:2}}>{l}</div>
              <div style={{color:T.text,fontSize:12}}>{v}</div>
            </div>
          ))}
        </div>
        {/* Keep/Release summary */}
        {(kept>0||released>0)&&(
          <div style={{display:"flex",gap:10,marginBottom:16}}>
            {kept>0&&<div style={{flex:1,background:`rgba(${rgb(T.accentC)},.08)`,border:glowBorder(T.accentC,.25),borderRadius:10,padding:"10px 14px",textAlign:"center"}}><div style={{color:T.accentC,fontSize:20,fontWeight:700}}>{kept}</div><div style={{color:T.muted,fontSize:11}}>🐟 Kept</div></div>}
            {released>0&&<div style={{flex:1,background:`rgba(${rgb(T.accentD)},.08)`,border:glowBorder(T.accentD,.25),borderRadius:10,padding:"10px 14px",textAlign:"center"}}><div style={{color:T.accentD,fontSize:20,fontWeight:700}}>{released}</div><div style={{color:T.muted,fontSize:11}}>🔄 Released</div></div>}
          </div>
        )}
        {trip.notes&&(
          <div style={{background:T.bg,borderRadius:10,padding:"12px 14px",marginBottom:16}}>
            <div style={{color:T.muted,fontSize:10,marginBottom:4}}>📝 Trip Notes</div>
            <div style={{color:T.text,fontSize:13,lineHeight:1.6}}>{trip.notes}</div>
          </div>
        )}
        {linked.length>0&&(
          <div>
            <div style={{color:T.text,fontWeight:600,fontSize:13,marginBottom:10}}>🎣 Catches on This Trip</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:8}}>
              {linked.map(c=>{
                const sp=SPECIES[c.species]||{};
                return(
                  <div key={c.id} style={{background:T.bg,border:`1px solid ${T.border}`,borderRadius:10,padding:"10px 12px",display:"flex",gap:10,alignItems:"center"}}>
                    {c.photo?<img src={c.photo} alt="" style={{width:44,height:34,objectFit:"cover",borderRadius:6,flexShrink:0}}/>:<FishSVG species={c.species} size={44}/>}
                    <div style={{flex:1}}>
                      <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:12}}>{c.species}</div>
                      <div style={{color:T.muted,fontSize:11}}>{c.weight} lbs · {c.length}" {isTrophy(c)?"🏆":""}</div>
                      <div style={{color:T.muted,fontSize:10}}>{c.bait||""}</div>
                      {(c.kept||c.released)&&<Pill color={c.kept?T.accentC:T.accentD} small>{c.kept?"Kept":"Released"}</Pill>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TripCatchesSection({catches,selectedCatchIds,toggleCatch,keepRelease,toggleKR,inlineCatches,setInlineCatches,tripLocation,tripProvince,tripDate}){
  const[mode,setMode]=useState(catches.length>0?"link":"add"); // link | add
  const blankInline=()=>({species:Object.keys(SPECIES)[0],weight:"",length:"",bait:ALL_BAITS[0],time:"",notes:"",kr:""});
  const[draft,setDraft]=useState(blankInline());
  const sd=(k,v)=>setDraft(p=>({...p,[k]:v}));

  function addInline(){
    if(!draft.weight||!draft.length)return;
    setInlineCatches(p=>[...p,{...draft}]);
    setDraft(blankInline());
  }
  function removeInline(i){setInlineCatches(p=>p.filter((_,j)=>j!==i));}

  const totalAdded=selectedCatchIds.length+inlineCatches.length;

  return(
    <div style={{marginBottom:16}}>
      {/* Section header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <div style={{color:T.muted,fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:".07em"}}>
          🎣 Catches on This Trip
          {totalAdded>0&&<span style={{color:T.accent,marginLeft:8}}>({totalAdded} added)</span>}
        </div>
        <div style={{display:"flex",gap:6}}>
          {catches.length>0&&(
            <button type="button" onClick={()=>setMode("link")} style={{background:mode==="link"?`rgba(${rgb(T.accent)},.15)`:"transparent",color:mode==="link"?T.accent:T.muted,border:`1px solid ${mode==="link"?T.accent:T.border}`,borderRadius:7,padding:"4px 12px",fontSize:11,cursor:"pointer",fontWeight:mode==="link"?700:400}}>
              🔗 Link Existing
            </button>
          )}
          <button type="button" onClick={()=>setMode("add")} style={{background:mode==="add"?`rgba(${rgb(T.accentD)},.15)`:"transparent",color:mode==="add"?T.accentD:T.muted,border:`1px solid ${mode==="add"?T.accentD:T.border}`,borderRadius:7,padding:"4px 12px",fontSize:11,cursor:"pointer",fontWeight:mode==="add"?700:400}}>
            ＋ Add Manually
          </button>
        </div>
      </div>

      {/* ── LINK EXISTING ── */}
      {mode==="link"&&catches.length>0&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6,maxHeight:220,overflowY:"auto",padding:"2px 0",background:T.bg,borderRadius:10,border:`1px solid ${T.border}`,padding:8}}>
          {[...catches].sort((a,b)=>b.date.localeCompare(a.date)).map(c=>{
            const sp=SPECIES[c.species]||{};
            const sel=selectedCatchIds.includes(c.id);
            const kr=keepRelease[c.id];
            return(
              <div key={c.id} style={{background:sel?`rgba(${rgb(T.accent)},.12)`:T.card,border:`1px solid ${sel?T.accent:T.border}`,borderRadius:8,padding:"7px 8px",cursor:"pointer",transition:"all .15s"}}>
                <div onClick={()=>toggleCatch(c.id)} style={{display:"flex",alignItems:"center",gap:7,marginBottom:sel?5:0}}>
                  {c.photo?<img src={c.photo} alt="" style={{width:28,height:22,objectFit:"cover",borderRadius:4,flexShrink:0}}/>:<FishSVG species={c.species} size={28}/>}
                  <div style={{flex:1,overflow:"hidden"}}>
                    <div style={{color:sel?T.accent:sp.color||T.text,fontSize:10,fontWeight:700,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.species}</div>
                    <div style={{color:T.muted,fontSize:9}}>{c.weight} lbs · {c.date.slice(5)}</div>
                  </div>
                  {sel&&<div style={{color:T.accent,fontSize:11}}>✓</div>}
                </div>
                {sel&&(
                  <div style={{display:"flex",gap:4}}>
                    <button type="button" onClick={()=>toggleKR(c.id,"kept")} style={{flex:1,background:kr==="kept"?`rgba(${rgb(T.accentC)},.2)`:"transparent",border:`1px solid ${kr==="kept"?T.accentC:T.border}`,color:kr==="kept"?T.accentC:T.muted,borderRadius:4,padding:"2px 0",fontSize:8,cursor:"pointer",fontWeight:700}}>KEPT</button>
                    <button type="button" onClick={()=>toggleKR(c.id,"released")} style={{flex:1,background:kr==="released"?`rgba(${rgb(T.accentD)},.2)`:"transparent",border:`1px solid ${kr==="released"?T.accentD:T.border}`,color:kr==="released"?T.accentD:T.muted,borderRadius:4,padding:"2px 0",fontSize:8,cursor:"pointer",fontWeight:700}}>C&R</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── ADD MANUALLY ── */}
      {mode==="add"&&(
        <div style={{background:T.bg,border:`1px solid ${T.border}`,borderRadius:10,padding:12}}>
          {/* Previously added inline catches */}
          {inlineCatches.length>0&&(
            <div style={{marginBottom:12}}>
              <div style={{color:T.muted,fontSize:10,fontWeight:700,marginBottom:6,textTransform:"uppercase",letterSpacing:".06em"}}>Added to this trip:</div>
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {inlineCatches.map((ic,i)=>{
                  const sp=SPECIES[ic.species]||{};
                  return(
                    <div key={i} style={{display:"flex",alignItems:"center",gap:10,background:T.card,borderRadius:8,padding:"8px 12px",border:`1px solid ${T.border}`}}>
                      <FishSVG species={ic.species} size={36}/>
                      <div style={{flex:1}}>
                        <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:12}}>{ic.species}</div>
                        <div style={{color:T.muted,fontSize:11}}>{ic.weight} lbs · {ic.length}" · {ic.bait||"—"}{ic.time?" · "+ic.time:""}</div>
                        {ic.notes&&<div style={{color:T.dim,fontSize:10,fontStyle:"italic"}}>"{ic.notes}"</div>}
                      </div>
                      {ic.kr&&<Pill color={ic.kr==="kept"?T.accentC:T.accentD} small>{ic.kr==="kept"?"Kept":"C&R"}</Pill>}
                      <button type="button" onClick={()=>removeInline(i)} style={{background:"none",border:"none",color:T.danger,cursor:"pointer",fontSize:16,padding:"0 4px"}}>✕</button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Draft entry form */}
          <div style={{borderTop:inlineCatches.length>0?`1px solid ${T.border}`:"none",paddingTop:inlineCatches.length>0?12:0}}>
            <div style={{color:T.muted,fontSize:10,fontWeight:700,marginBottom:8,textTransform:"uppercase",letterSpacing:".06em"}}>
              {inlineCatches.length>0?"Add another catch:":"Log a catch directly:"}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"0 10px"}}>
              <Field label="Species">
                <select value={draft.species} onChange={e=>sd("species",e.target.value)} style={selSx}>
                  {Object.keys(SPECIES).map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Weight (lbs) *">
                <input type="number" step=".1" value={draft.weight} onChange={e=>sd("weight",e.target.value)} style={ISX} placeholder="e.g. 4.5"/>
              </Field>
              <Field label='Length (in) *'>
                <input type="number" step=".5" value={draft.length} onChange={e=>sd("length",e.target.value)} style={ISX} placeholder="e.g. 22"/>
              </Field>
              <Field label="Bait / Lure">
                <select value={draft.bait} onChange={e=>sd("bait",e.target.value)} style={selSx}>
                  {ALL_BAITS.map(b=><option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="Time (optional)">
                <input type="time" value={draft.time} onChange={e=>sd("time",e.target.value)} style={ISX}/>
              </Field>
              <Field label="Kept or Released">
                <select value={draft.kr} onChange={e=>sd("kr",e.target.value)} style={selSx}>
                  <option value="">— Not specified —</option>
                  <option value="kept">🐟 Kept</option>
                  <option value="released">🔄 Catch & Release</option>
                </select>
              </Field>
            </div>
            <Field label="Quick Notes">
              <input type="text" value={draft.notes} onChange={e=>sd("notes",e.target.value)} style={ISX} placeholder="e.g. Hit on the weed edge, great fight"/>
            </Field>
            <button type="button" onClick={addInline} disabled={!draft.weight||!draft.length} style={{background:(!draft.weight||!draft.length)?T.border:`linear-gradient(135deg,${T.accentD},#008844)`,color:(!draft.weight||!draft.length)?T.dim:"#000",border:"none",borderRadius:8,padding:"9px 20px",fontWeight:700,fontSize:12,cursor:(!draft.weight||!draft.length)?"not-allowed":"pointer",width:"100%",marginTop:4}}>
              ＋ Add This Catch to Trip
            </button>
          </div>
        </div>
      )}

      {/* Combined summary pill */}
      {totalAdded>0&&(
        <div style={{marginTop:8,color:T.muted,fontSize:11}}>
          {selectedCatchIds.length>0&&<span style={{color:T.accent}}>🔗 {selectedCatchIds.length} linked from log</span>}
          {selectedCatchIds.length>0&&inlineCatches.length>0&&<span style={{color:T.dim}}> · </span>}
          {inlineCatches.length>0&&<span style={{color:T.accentD}}>＋ {inlineCatches.length} added manually</span>}
          <span style={{color:T.dim}}> — will be saved to your catch log automatically</span>
        </div>
      )}
    </div>
  );
}

function TripReportsPage({user, catches, setUser}){

  if(!DB.trips[user.id])        DB.trips[user.id]=[];
  if(!DB.notifications[user.id])DB.notifications[user.id]=[];
  const[tab,setTab]=useState("mine");
  const[trips,setTrips]=useState([...(DB.trips[user.id]||[])]);
  const[showForm,setShowForm]=useState(false);
  const[viewTrip,setViewTrip]=useState(null);
  const[deleteConfirm,setDeleteConfirm]=useState(null);
  const[selectedCatchIds,setSelectedCatchIds]=useState([]);
    const[showExport,setShowExport]=useState(false);

  const[filterProvince,setFilterProvince]=useState("all");
  const[filterLocation,setFilterLocation]=useState("all");
  const[filterSpecies,setFilterSpecies]=useState("all");
  const[filterRating,setFilterRating]=useState(0);
  const[searchText,setSearchText]=useState("");
  const defaultProvince=user.province||"MB";
  const[weatherFetched,setWeatherFetched]=useState(false);
  const[form,setForm]=useState({
    title:"",date:new Date().toISOString().slice(0,10),province:defaultProvince,
    location:PROVINCE_LOCATIONS[defaultProvince]?.[0]||"",duration:"Full day",
    companions:"Solo",weather:WEATHER[0],water:WATER[0],notes:"",rating:5,
    launchSite:"",boatType:"No boat (shore)",totalHours:"",fuelCost:"",
    fuelUnit:"litres",route:"",
  });
  const sf=(k,v)=>setForm(p=>({...p,[k]:v}));
  const toggleCatch=id=>setSelectedCatchIds(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);

  const[keepRelease,setKeepRelease]=useState({});
  const toggleKR=(id,val)=>setKeepRelease(p=>({...p,[id]:val}));
  const[inlineCatches,setInlineCatches]=useState([]); // catches added directly in trip form

  function saveTrip(){
    if(!form.title.trim()){
      alert("Please enter a trip title before saving.");
      return;
    }
    const loc = form.location || PROVINCE_LOCATIONS[form.province]?.[0] || "Unknown Location";

    const inlineIds = [];
    inlineCatches.forEach((ic,i)=>{
      if(!ic.species||!ic.weight||!ic.length) return;
      const nc={...ic, id:user.id+"_trip_"+Date.now()+"_"+i, uid:user.id,
        location:loc, province:form.province, date:form.date,
        weather:form.weather, water:form.water,
        kept:ic.kr==="kept"||undefined, released:ic.kr==="released"||undefined};
      delete nc.kr;
      DB.catches[user.id]=[...(DB.catches[user.id]||[]),nc];
      inlineIds.push(nc.id);
    });
    const allLinkedIds=[...selectedCatchIds,...inlineIds];

    const linkedCatches=(DB.catches[user.id]||[]).filter(c=>selectedCatchIds.includes(c.id));
    linkedCatches.forEach(c=>{
      if(keepRelease[c.id]==="kept")c.kept=true,delete c.released;
      if(keepRelease[c.id]==="released")c.released=true,delete c.kept;
    });
    const trip={...form,location:loc,id:"t_"+user.id+"_"+Date.now(),uid:user.id,catchIds:allLinkedIds};
    if(!DB.trips[user.id])DB.trips[user.id]=[];
    DB.trips[user.id]=[trip,...DB.trips[user.id]];
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx].coins=(DB.users[idx].coins||0)+10;
    setUser({...DB.users[idx]});
    scheduleSave(DB.users[idx]);
    setShowForm(false);
    setSelectedCatchIds([]);
    setKeepRelease({});
    setInlineCatches([]);
    setTab("mine");
    setTrips([...DB.trips[user.id]]); // refresh after all state updates
    const rP=user.province||"MB";
    setForm({title:"",date:new Date().toISOString().slice(0,10),province:rP,location:PROVINCE_LOCATIONS[rP]?.[0]||"",duration:"Full day",companions:"Solo",weather:WEATHER[0],water:WATER[0],notes:"",rating:5,launchSite:"",boatType:"No boat (shore)",totalHours:"",fuelCost:"",fuelUnit:"litres",route:""});
  }

  function doDelete(trip){
    DB.trips[user.id]=(DB.trips[user.id]||[]).filter(t=>t.id!==trip.id);
    setTrips([...DB.trips[user.id]]);setDeleteConfirm(null);
  }

  const locOptions=PROVINCE_LOCATIONS[form.province]||[];
  const allTrips=DB.users.flatMap(u=>(DB.trips[u.id]||[]).map(t=>({...t,_author:u})));
  const exploreLocations=filterProvince==="all"?[...new Set(allTrips.map(t=>t.location))].sort():[...new Set(allTrips.filter(t=>t.province===filterProvince).map(t=>t.location))].sort();
  let exploreFiltered=allTrips.filter(t=>{
    if(filterProvince!=="all"&&t.province!==filterProvince)return false;
    if(filterLocation!=="all"&&t.location!==filterLocation)return false;
    if(filterRating>0&&(t.rating||0)<filterRating)return false;
    if(searchText.trim()){const q=searchText.toLowerCase();if(!t.title.toLowerCase().includes(q)&&!t.location.toLowerCase().includes(q)&&!(t.notes||"").toLowerCase().includes(q))return false;}
    if(filterSpecies!=="all"){const c=DB.catches[t.uid]||[];const linked=c.filter(x=>(t.catchIds||[]).includes(x.id));if(!linked.some(x=>x.species===filterSpecies))return false;}
    return true;
  }).sort((a,b)=>b.date.localeCompare(a.date));

  return(
    <div>
      <TripDetailModal trip={viewTrip} allCatches={[...Object.values(DB.catches).flat()]} onClose={()=>setViewTrip(null)}/>
      {deleteConfirm&&(
        <div onClick={()=>setDeleteConfirm(null)} style={{position:"fixed",inset:0,background:"#000c",zIndex:600,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{background:T.card,border:glowBorder(T.danger,.5),borderRadius:18,padding:28,maxWidth:360,width:"100%",textAlign:"center"}}>
            <div style={{fontSize:36,marginBottom:10}}>🗑️</div>
            <div style={{color:T.text,fontSize:17,fontWeight:700,marginBottom:6}}>Delete "{deleteConfirm.title}"?</div>
            <div style={{color:T.muted,fontSize:13,marginBottom:20}}>Linked catches remain in your log.</div>
            <div style={{display:"flex",gap:10}}><PBtn onClick={()=>doDelete(deleteConfirm)} color={T.danger} style={{flex:1}}>Delete</PBtn><GBtn onClick={()=>setDeleteConfirm(null)} style={{flex:1}}>Cancel</GBtn></div>
          </div>
        </div>
      )}


      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{color:T.text,fontSize:18,fontWeight:700}}>📓 Trip Reports</div>
          <div style={{color:T.muted,fontSize:12,marginTop:2}}>Full outing logs with auto-summaries, keep/release tracking, and export. +🪙10 per report</div>
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          
          <button onClick={()=>setShowExport(p=>!p)} style={{background:showExport?T.card:T.card,color:T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"8px 14px",fontSize:11,cursor:"pointer"}}>📤 Export</button>
          {tab==="mine"&&<PBtn onClick={()=>setShowForm(!showForm)}>+ New Trip</PBtn>}
        </div>
      </div>

      {/* Export panel */}
      {showExport&&(
        <Card style={{marginBottom:16,border:glowBorder(T.accentC,.3)}}>
          <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>📤 Export Your Data</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
            {[
              {icon:"📊",label:"CSV",desc:"All catches in spreadsheet format",action:()=>exportCSV(catches,user.username),color:T.accentD},
              {icon:"📋",label:"PDF Trip Reports",desc:"Print-ready trip summaries",action:()=>exportTripsPDF(trips,catches,user.username),color:T.accentC},
              {icon:"🗺️",label:"GPX / Map",desc:"Import to Garmin, Google Maps, etc.",action:()=>exportGPX(catches,user.username),color:T.accent},
            ].map(e=>(
              <button key={e.label} onClick={e.action} style={{background:T.bg,border:`1px solid ${e.color}40`,borderRadius:12,padding:"14px 16px",cursor:"pointer",textAlign:"left",transition:"border-color .2s"}} onMouseEnter={ev=>ev.currentTarget.style.borderColor=e.color} onMouseLeave={ev=>ev.currentTarget.style.borderColor=e.color+"40"}>
                <div style={{fontSize:24,marginBottom:6}}>{e.icon}</div>
                <div style={{color:e.color,fontWeight:700,fontSize:13,marginBottom:3}}>{e.label}</div>
                <div style={{color:T.muted,fontSize:11}}>{e.desc}</div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Tabs */}
      <div style={{display:"flex",gap:8,marginBottom:20}}>
        {[["mine","📓 My Trips"],["explore","🌎 Explore"]].map(([t,l])=>(
          <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:tab===t?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"8px 20px",fontSize:13,cursor:"pointer",fontWeight:tab===t?700:400}}>{l}</button>
        ))}
      </div>

      {/* ══ MY TRIPS ══ */}
      {tab==="mine"&&(<>
        {showForm&&(
          <Card style={{marginBottom:20,border:glowBorder(T.accent,.3)}}>
            <div style={{color:T.accent,fontWeight:700,fontSize:15,marginBottom:14}}>📓 New Trip Report</div>
            <TI label="Trip Title *" type="text" placeholder='e.g. "Lake Winnipeg Opening Weekend"' value={form.title} onChange={e=>sf("title",e.target.value)}/>
            {/* Smart suggestions */}
            <LocationIntelCard location={form.location} onPickSpecies={null} onPickLure={null}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"0 12px"}}>
              <Field label="Date"><input type="date" value={form.date} onChange={e=>sf("date",e.target.value)} style={ISX}/></Field>
              <Field label="Province">
                <select value={form.province} onChange={e=>{sf("province",e.target.value);sf("location",PROVINCE_LOCATIONS[e.target.value]?.[0]||"");}} style={selSx}>
                  {PROVINCES.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
                </select>
              </Field>
              <Field label="Location">
                <select value={form.location} onChange={e=>sf("location",e.target.value)} style={selSx}>
                  {locOptions.map(l=><option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
              <Field label="Duration">
                <select value={form.duration} onChange={e=>sf("duration",e.target.value)} style={selSx}>
                  {DURATIONS.map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label="Hours on Water">
                <input type="number" step="0.5" value={form.totalHours} onChange={e=>sf("totalHours",e.target.value)} style={ISX} placeholder="e.g. 6.5"/>
              </Field>
              <Field label="Companions">
                <select value={form.companions} onChange={e=>sf("companions",e.target.value)} style={selSx}>
                  {COMPANIONS.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Vessel / Access">
                <select value={form.boatType} onChange={e=>sf("boatType",e.target.value)} style={selSx}>
                  {BOAT_TYPES.map(b=><option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="Launch Site">
                <input type="text" value={form.launchSite} onChange={e=>sf("launchSite",e.target.value)} style={ISX} placeholder="e.g. Grand Beach boat launch"/>
              </Field>
              <Field label="Route / Areas Fished">
                <input type="text" value={form.route} onChange={e=>sf("route",e.target.value)} style={ISX} placeholder="e.g. North reef → south bay → channel"/>
              </Field>
              <Field label="Fuel Cost ($)">
                <input type="number" step="0.01" value={form.fuelCost} onChange={e=>sf("fuelCost",e.target.value)} style={ISX} placeholder="e.g. 45.00"/>
              </Field>
              <Field label="Weather">
                <select value={form.weather} onChange={e=>sf("weather",e.target.value)} style={selSx}>
                  {WEATHER.map(w=><option key={w} value={w}>{w}</option>)}
                </select>
              </Field>
              <Field label="Water">
                <select value={form.water} onChange={e=>sf("water",e.target.value)} style={selSx}>
                  {WATER.map(w=><option key={w} value={w}>{w}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Trip Rating"><StarRating value={form.rating} onChange={v=>sf("rating",v)}/></Field>
            <Field label="Trip Notes">
              <textarea value={form.notes} onChange={e=>sf("notes",e.target.value)} style={{...ISX,minHeight:80,resize:"vertical"}} placeholder="Memorable moments, conditions, tips for next time..."/>
            </Field>
            {/* ── Catches Section: Link existing OR add manually ── */}
            <TripCatchesSection
              catches={catches}
              selectedCatchIds={selectedCatchIds}
              toggleCatch={toggleCatch}
              keepRelease={keepRelease}
              toggleKR={toggleKR}
              inlineCatches={inlineCatches}
              setInlineCatches={setInlineCatches}
              tripLocation={form.location}
              tripProvince={form.province}
              tripDate={form.date}
            />
            <div style={{display:"flex",gap:10,marginTop:4}}>
              <PBtn onClick={saveTrip}>Save Trip Report</PBtn>
              <GBtn onClick={()=>{setShowForm(false);setSelectedCatchIds([]);setKeepRelease({});setInlineCatches([]);}}>Cancel</GBtn>
            </div>
          </Card>
        )}
        {trips.length===0&&!showForm?(
          <div style={{textAlign:"center",padding:"60px 0"}}>
            <div style={{fontSize:48,marginBottom:12}}>📓</div>
            <div style={{color:T.text,fontSize:16,fontWeight:600,marginBottom:8}}>No trip reports yet</div>
            <div style={{color:T.muted,fontSize:13,marginBottom:20}}>Document your outings with launch sites, fuel costs, routes, keep/release records, and auto-generated summaries.</div>
            <PBtn onClick={()=>setShowForm(true)}>Write Your First Trip Report</PBtn>
          </div>
        ):(
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:14}}>
            {trips.map(trip=>(<TripCard key={trip.id} trip={trip} user={user} allCatches={catches} onClick={setViewTrip} onDelete={setDeleteConfirm}/>))}
          </div>
        )}
      </>)}

      {/* ══ EXPLORE ══ */}
      {tab==="explore"&&(<>
        <div style={{position:"relative",marginBottom:14}}>
          <input value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="Search trips, locations, notes…" style={{...ISX,paddingLeft:36}}/>
          <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",color:T.muted,fontSize:14}}>🔍</span>
          {searchText&&<button onClick={()=>setSearchText("")} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:T.muted,cursor:"pointer",fontSize:13}}>✕</button>}
        </div>
        <Card style={{marginBottom:14,padding:"14px 16px"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:10,alignItems:"end"}}>
            <Field label="🍁 Province" style={{marginBottom:0}}>
              <select value={filterProvince} onChange={e=>{setFilterProvince(e.target.value);setFilterLocation("all");}} style={selSx}>
                <option value="all">🇨🇦 All Canada</option>
                {PROVINCES.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="📍 Lake / River" style={{marginBottom:0}}>
              <select value={filterLocation} onChange={e=>setFilterLocation(e.target.value)} style={selSx}>
                <option value="all">All Locations</option>
                {exploreLocations.map(l=><option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="🐟 Species" style={{marginBottom:0}}>
              <select value={filterSpecies} onChange={e=>setFilterSpecies(e.target.value)} style={selSx}>
                <option value="all">All Species</option>
                {Object.keys(SPECIES).map(s=><option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="⭐ Min Rating" style={{marginBottom:0}}>
              <select value={filterRating} onChange={e=>setFilterRating(Number(e.target.value))} style={selSx}>
                <option value={0}>Any</option>
                {[5,4,3,2,1].map(n=><option key={n} value={n}>{"★".repeat(n)}+</option>)}
              </select>
            </Field>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:10}}>
            <div style={{color:T.muted,fontSize:12}}>{exploreFiltered.length} trip{exploreFiltered.length!==1?"s":""} found</div>
            {(filterProvince!=="all"||filterLocation!=="all"||filterSpecies!=="all"||filterRating>0||searchText)&&(
              <button onClick={()=>{setFilterProvince("all");setFilterLocation("all");setFilterSpecies("all");setFilterRating(0);setSearchText("");}} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:8,padding:"4px 12px",fontSize:11,cursor:"pointer"}}>✕ Clear</button>
            )}
          </div>
        </Card>
        {exploreFiltered.length===0?(
          <div style={{textAlign:"center",padding:"48px 0"}}>
            <div style={{fontSize:40,marginBottom:12}}>🔍</div>
            <div style={{color:T.text,fontSize:15,fontWeight:600}}>No trips match your filters</div>
          </div>
        ):(
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:14}}>
            {exploreFiltered.map((trip,i)=>{
              const author=trip._author;
              const authorCatches=DB.catches[trip.uid]||[];
              const linked=authorCatches.filter(c=>(trip.catchIds||[]).includes(c.id));
              const totalW=linked.reduce((a,c)=>a+c.weight,0);
              const trophies=linked.filter(isTrophy).length;
              const species=[...new Set(linked.map(c=>c.species))];
              const aRank=getRank(calcScore(authorCatches));
              const isOwn=trip.uid===user.id;
              return(
                <div key={trip.id+i} onClick={()=>setViewTrip(trip)} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="none"}
                  style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,overflow:"hidden",cursor:"pointer",transition:"transform .15s"}}>
                  <div style={{background:"linear-gradient(135deg,#0a1f2e,#0d2a1a)",padding:"12px 14px",borderBottom:`1px solid ${T.border}`}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
                      <div style={{color:T.accent,fontWeight:800,fontSize:13,flex:1,marginRight:8}}>{trip.title}</div>
                      <StarRating value={trip.rating||0}/>
                    </div>
                    <div style={{color:T.muted,fontSize:10}}>📍 {trip.location} · 🍁 {PROVINCES.find(p=>p.code===trip.province)?.name||trip.province} · {trip.date}</div>
                  </div>
                  <div style={{padding:"10px 14px"}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,paddingBottom:6,borderBottom:`1px solid ${T.border}`}}>
                      {author?.profilePic?<img src={author.profilePic} alt="" style={{width:24,height:24,borderRadius:"50%",objectFit:"cover",border:`1px solid ${aRank.color}`}}/>:<div style={{width:24,height:24,borderRadius:"50%",background:`rgba(${rgb(aRank.color)},.2)`,border:`1px solid ${aRank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700,color:aRank.color,flexShrink:0}}>{initials(author?.username||"?")}</div>}
                      <span style={{color:T.muted,fontSize:11,fontWeight:600}}>{author?.username}</span>
                      <span style={{color:aRank.color,fontSize:9}}>{aRank.icon}</span>
                      {isOwn&&<Pill color={T.accent} small>You</Pill>}
                    </div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:8}}>
                      {[["🎣",linked.length,""],["⚖️",totalW.toFixed(1),"lbs"],["🏆",trophies,""],["⏱️",trip.duration,""]].map(([icon,v,l])=>(
                        <div key={icon} style={{background:T.bg,borderRadius:6,padding:"5px 4px",textAlign:"center"}}>
                          <div style={{fontSize:11}}>{icon}</div>
                          <div style={{color:T.text,fontWeight:700,fontSize:10}}>{v} {l}</div>
                        </div>
                      ))}
                    </div>
                    {species.length>0&&<div style={{display:"flex",gap:3,flexWrap:"wrap",marginBottom:6}}>{species.slice(0,4).map(sp=><span key={sp} style={{background:`rgba(${rgb(SPECIES[sp]?.color||T.accent)},.1)`,color:SPECIES[sp]?.color||T.accent,borderRadius:20,padding:"1px 7px",fontSize:8,fontWeight:700}}>{sp}</span>)}</div>}
                    {trip.notes&&<div style={{color:T.muted,fontSize:10,fontStyle:"italic",borderTop:`1px solid ${T.border}`,paddingTop:5}}>"{trip.notes.slice(0,80)}{trip.notes.length>80?"…":""}"</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>)}
    </div>
  );
}

const FISHING_SEASONS = [

  {name:"Walleye Opener",       province:["MB","SK","ON"],     startMM:5,startDD:14,endMM:5,endDD:21, species:"Walleye",       icon:"🎣", tip:"Fish rocky points and windswept shores at dawn. Walleye stack up post-spawn."},
  {name:"Walleye Opener",       province:["AB"],               startMM:5,startDD:15,endMM:5,endDD:22, species:"Walleye",       icon:"🎣", tip:"Beaver Dam Creek and Lac La Biche produce well at opener."},
  {name:"Muskie Season Opens",  province:["ON","MB"],          startMM:6,startDD:15,endMM:6,endDD:22, species:"Muskellunge",   icon:"👑", tip:"Early season muskies are aggressive. Work weed edges and rocky points."},
  {name:"Pike Season Opens",    province:["BC","AB","SK","MB"],startMM:5,startDD:1, endMM:5,endDD:7,  species:"Northern Pike",  icon:"🐍", tip:"Big pike cruise shallow bays right after ice-out. Early May is prime."},
  {name:"Trout Season Opens",   province:["ON","QC"],          startMM:4,startDD:28,endMM:5,endDD:5,  species:"Brook Trout",   icon:"🌊", tip:"Stream trout are active right at opener. Use small spinners or dry flies."},
  {name:"Bass Season Opens",    province:["ON","QC"],          startMM:6,startDD:24,endMM:6,endDD:30, species:"Largemouth Bass",icon:"🎯", tip:"Largemouth hit topwater hard right at opener. Lily pads and docks."},
  {name:"Chinook Salmon Run",   province:["BC"],               startMM:7,startDD:1, endMM:7,endDD:10, species:"Chinook Salmon", icon:"🐟", tip:"Fraser River peak summer chinook. Check DFO for current openings."},
  {name:"Adams River Sockeye",  province:["BC"],               startMM:9,startDD:28,endMM:10,endDD:10,species:"Sockeye Salmon", icon:"🔴", tip:"Adams River dominant run peak. One of nature's greatest spectacles."},
  {name:"Miramichi Salmon Run", province:["NB"],               startMM:6,startDD:1, endMM:6,endDD:10, species:"Brook Trout",   icon:"🌿", tip:"Atlantic salmon begin entering the Miramichi in early June."},
  {name:"Ice Fishing Season",   province:["MB","SK","ON","AB"],startMM:12,startDD:15,endMM:12,endDD:25,species:"Walleye",      icon:"❄️", tip:"Ice is typically safe by mid-December. Walleye and perch are active."},
  {name:"Ice Fishing Peaks",    province:["MB","SK","ON","AB"],startMM:1, startDD:10,endMM:1, endDD:17, species:"Yellow Perch", icon:"❄️", tip:"January produces the best ice fishing of the year. Perch are stacked."},
  {name:"Spring Walleye Spawn", province:["MB","SK","ON"],     startMM:4,startDD:20,endMM:5,endDD:5,  species:"Walleye",       icon:"🌱", tip:"Pre-spawn walleye move to river mouths and rocky points. Prime time."},
  {name:"Coho Salmon Run",      province:["BC"],               startMM:9,startDD:15,endMM:9,endDD:25, species:"Coho Salmon",   icon:"🐟", tip:"September coho are chrome bright. Rivers and ocean trolling both excellent."},
  {name:"Lake Trout Spawning",  province:["ON","MB","SK"],     startMM:10,startDD:10,endMM:10,endDD:20,species:"Lake Trout",   icon:"🏔️", tip:"Lake trout concentrate on rocky shoals pre-spawn. Best fall laker fishing."},
  {name:"Steelhead Run",        province:["BC"],               startMM:9,startDD:1, endMM:9,endDD:10, species:"Rainbow Trout",  icon:"⚡", tip:"Skeena and Thompson steelhead begin entering rivers in September."},
];

function moonFishingIndex(dateStr){
  const phase = getMoonPhase(dateStr);
  const idx = {"🌑 New Moon":0.9,"🌒 Waxing Crescent":0.7,"🌓 First Quarter":0.6,
    "🌔 Waxing Gibbous":0.75,"🌕 Full Moon":0.95,"🌖 Waning Gibbous":0.8,
    "🌗 Last Quarter":0.65,"🌘 Waning Crescent":0.7};
  return idx[phase]||0.6;
}

function generateReminders(user, catches, trips){
  const now    = new Date("2026-05-13"); // app's current date
  const today  = now.toISOString().slice(0,10);
  const mm     = now.getMonth()+1;
  const dd     = now.getDate();
  const prov   = user.province||"MB";
  const reminders = [];

  const sortedCatches=[...catches].sort((a,b)=>b.date.localeCompare(a.date));
  const lastCatch=sortedCatches[0];
  if(lastCatch){
    const daysSince=Math.floor((now-new Date(lastCatch.date))/86400000);
    if(daysSince>=21){
      reminders.push({id:"inactive_3w",type:"nudge",icon:"📅",priority:2,read:false,ts:today+"T08:00:00",
        title:"It's been a while!",
        body:`You haven't logged a catch in ${daysSince} days. ${lastCatch.species} was your last — time to get back out there!`,
        action:"Log a Catch",nav:"log"});
    } else if(daysSince>=10){
      reminders.push({id:"inactive_10d",type:"nudge",icon:"🎣",priority:1,read:false,ts:today+"T08:00:00",
        title:"Haven't seen you on the water",
        body:`${daysSince} days since your last catch. The fish aren't going to catch themselves.`,
        action:"Log a Catch",nav:"log"});
    }
  } else {
    reminders.push({id:"first_catch",type:"nudge",icon:"🎣",priority:3,read:false,ts:today+"T08:00:00",
      title:"Log your first catch!",
      body:"Your catch log is empty. Start logging and unlock achievements, climb the leaderboard, and discover your fishing patterns.",
      action:"Log Now",nav:"log"});
  }

  const sortedTrips=[...trips].sort((a,b)=>b.date.localeCompare(a.date));
  const lastTrip=sortedTrips[0];
  if(catches.length>=5&&!lastTrip){
    reminders.push({id:"no_trips",type:"nudge",icon:"📓",priority:1,read:false,ts:today+"T09:00:00",
      title:"Document your trips",
      body:`You have ${catches.length} catches but no trip reports. A trip report lets you log launch sites, fuel costs, routes, and get auto-generated summaries.`,
      action:"Write a Trip Report",nav:"trips"});
  } else if(lastTrip){
    const tripDays=Math.floor((now-new Date(lastTrip.date))/86400000);
    if(tripDays>30&&catches.filter(c=>new Date(c.date)>new Date(lastTrip.date)).length>=3){
      reminders.push({id:"trip_overdue",type:"nudge",icon:"📓",priority:1,read:false,ts:today+"T09:00:00",
        title:"New catches to document",
        body:`You've caught ${catches.filter(c=>new Date(c.date)>new Date(lastTrip.date)).length} fish since your last trip report "${lastTrip.title}". Worth documenting!`,
        action:"Write Trip Report",nav:"trips"});
    }
  }

  FISHING_SEASONS.forEach(season=>{
    if(!season.province.includes(prov))return;
    const openerDate=new Date(now.getFullYear(),season.startMM-1,season.startDD);
    const daysTo=Math.floor((openerDate-now)/86400000);
    if(daysTo>=0&&daysTo<=7){
      const urgency = daysTo===0?"TODAY":daysTo===1?"TOMORROW":`in ${daysTo} days`;
      reminders.push({id:`season_${season.name}_${prov}`,type:"season",icon:season.icon,priority:daysTo===0?4:daysTo===1?3:2,read:false,ts:today+"T07:00:00",
        title:`${season.name} — ${urgency}!`,
        body:season.tip,
        species:season.species,
        action:"Open Catch Log",nav:"log"});
    }
  });

  const moonIdx=moonFishingIndex(today);
  const moonPhase=getMoonPhase(today);
  if(moonIdx>=0.85){
    reminders.push({id:`moon_${today}`,type:"conditions",icon:"🌙",priority:2,read:false,ts:today+"T06:00:00",
      title:`${moonPhase} — Prime fishing tonight`,
      body:`${moonPhase} is one of the best moon phases for fishing. Walleye and muskie feed aggressively during low light. Plan an evening trip!`,
      action:"Check Analytics",nav:"analytics"});
  }

  const bySpecies={};
  catches.forEach(c=>{if(!bySpecies[c.species])bySpecies[c.species]=[];bySpecies[c.species].push(c);});

  const topSp=Object.entries(bySpecies).sort((a,b)=>b[1].length-a[1].length)[0];
  if(topSp){
    const [sp,arr]=topSp;

    const timed=arr.filter(c=>c.time);
    if(timed.length>=3){
      const hours=timed.map(c=>parseInt(c.time.slice(0,2))).filter(h=>!isNaN(h));
      const avgH=Math.round(hours.reduce((a,b)=>a+b,0)/hours.length);
      const isEveningFish=avgH>=17;
      const isMorningFish=avgH<=8;
      if(isEveningFish){
        reminders.push({id:`sp_timing_${sp}`,type:"intelligence",icon:"🧠",priority:1,read:false,ts:today+"T15:00:00",
          title:`${sp} peak time approaching`,
          body:`Your data shows you catch ${sp} best around ${avgH}:00. The next few hours are your proven window — worth heading out?`,
          action:"View Analytics",nav:"analytics"});
      } else if(isMorningFish){
        reminders.push({id:`sp_timing_morning_${sp}`,type:"intelligence",icon:"🌅",priority:1,read:false,ts:today+"T19:00:00",
          title:`Set an alarm for ${sp}`,
          body:`Your catch history shows ${sp} bite best before ${avgH+1}:00 AM. Set your alarm — tomorrow morning could be excellent.`,
          action:"View Analytics",nav:"analytics"});
      }
    }
  }

  const earned=new Set(user.achievements||[]);
  if(!earned.has("c5")&&catches.length>=3){
    reminders.push({id:"ach_c5_close",type:"achievement",icon:"🎖️",priority:1,read:false,ts:today+"T10:00:00",
      title:"Achievement almost unlocked!",
      body:`You need ${5-catches.length} more catch${5-catches.length!==1?"es":""} to unlock "Five Fish" and earn 🪙8 coins.`,
      action:"Log a Catch",nav:"log"});
  }
  if(!earned.has("t1")&&catches.length>=5){
    const closestSp=Object.entries(bySpecies).map(([sp,arr])=>{
      const info=SPECIES[sp]||{};
      const best=arr.reduce((a,c)=>c.weight>a.weight?c:a,arr[0]);
      const needed=Math.max(0,(info.minWeightTrophy||10)-best.weight);
      return {sp,needed,best:best.weight,threshold:info.minWeightTrophy||10};
    }).filter(x=>x.needed>0&&x.needed<5).sort((a,b)=>a.needed-b.needed)[0];
    if(closestSp){
      reminders.push({id:"trophy_close",type:"achievement",icon:"🏆",priority:2,read:false,ts:today+"T10:00:00",
        title:`Trophy ${closestSp.sp} is within reach`,
        body:`Your best ${closestSp.sp} is ${closestSp.best} lbs. You need just ${closestSp.needed.toFixed(1)} more lbs to hit trophy status (${closestSp.threshold} lbs). It's out there!`,
        action:"Log a Catch",nav:"log"});
    }
  }

  if(catches.length>=10){
    const uncaught=Object.keys(SPECIES).filter(s=>!bySpecies[s]&&SPECIES[s].rare);
    if(uncaught.length>0&&!earned.has("muskie")&&bySpecies["Northern Pike"]){
      reminders.push({id:"try_muskie",type:"intelligence",icon:"👑",priority:1,read:false,ts:today+"T11:00:00",
        title:"Ready for the fish of 10,000 casts?",
        body:`You've caught ${bySpecies["Northern Pike"].length} Northern Pike — you have the skill to target Muskellunge. Same water, much bigger challenge. Try a large bucktail on a figure-8 retrieve.`,
        action:"View Encyclopedia",nav:"encyclopedia"});
    }
  }

  if((user.loginStreak||0)>=3){
    reminders.push({id:`streak_${today}`,type:"nudge",icon:"🔥",priority:1,read:false,ts:today+"T20:00:00",
      title:`Protect your ${user.loginStreak}-day streak!`,
      body:"You're building a great streak. Log in tomorrow to keep it going and stay on track for the Weekly Warrior achievement.",
      action:"Stay Active",nav:"dashboard"});
  }

  const seen=new Set();
  return reminders
    .filter(r=>{ if(seen.has(r.id))return false;seen.add(r.id);return true; })
    .sort((a,b)=>b.priority-a.priority);
}

const NOTIF_TYPE_STYLE = {
  trophy:      {color:T.accentC,  bg:"#1a2010", border:"rgba(255,209,102,.3)", label:"🏆 Trophy Alert"},
  season:      {color:"#ff8c42",  bg:"#1f1508", border:"rgba(255,140,66,.3)",  label:"📅 Season"},
  nudge:       {color:T.accent,   bg:"#0d1f2e", border:"rgba(0,212,255,.2)",   label:"💬 Reminder"},
  conditions:  {color:T.accentE,  bg:"#160d2e", border:"rgba(167,139,250,.3)", label:"🌙 Conditions"},
  intelligence:{color:T.accentD,  bg:"#0a1f10", border:"rgba(6,255,165,.2)",   label:"🧠 Insight"},
  achievement: {color:T.accentB,  bg:"#1f0a14", border:"rgba(255,107,157,.3)", label:"🎖️ Achievement"},
};


function SocialPage({user, setUser, currentCatches}){
  const[tab,setTab]=useState("feed");
  const[searchQ,setSearchQ]=useState("");
  const friends=user.friends||[];

  function follow(uid){
    const idx=DB.users.findIndex(u=>u.id===user.id);
    if(!DB.users[idx].friends) DB.users[idx].friends=[];
    if(!DB.users[idx].friends.includes(uid)) DB.users[idx].friends.push(uid);
    setUser({...DB.users[idx]});
  }
  function unfollow(uid){
    const idx=DB.users.findIndex(u=>u.id===user.id);
    DB.users[idx].friends=(DB.users[idx].friends||[]).filter(id=>id!==uid);
    setUser({...DB.users[idx]});
  }

  // Feed: recent catches from followed anglers
  const feedCatches=friends.flatMap(fid=>{
    const fu=DB.users.find(u=>u.id===fid);
    return (DB.catches[fid]||[]).slice(0,5).map(c=>({...c,_user:fu}));
  }).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,30);

  // Discover: all users not followed
  const allOthers=DB.users.filter(u=>u.id!==user.id&&!friends.includes(u.id));
  const filtered=searchQ.trim()
    ?allOthers.filter(u=>u.username.toLowerCase().includes(searchQ.toLowerCase())||( u.location||"").toLowerCase().includes(searchQ.toLowerCase()))
    :allOthers;

  return(
    <div>
      <div style={{color:T.text,fontSize:18,fontWeight:700,marginBottom:16}}>👥 Friends</div>
      <div style={{display:"flex",gap:8,marginBottom:20}}>
        {[["feed","📰 Feed"],["following","✅ Following"],["discover","🔍 Discover"]].map(([t,l])=>(
          <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:tab===t?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"9px 18px",fontSize:12,cursor:"pointer",fontWeight:tab===t?700:400}}>{l}</button>
        ))}
      </div>

      {tab==="feed"&&(
        feedCatches.length===0
          ?<div style={{textAlign:"center",padding:"48px 0"}}>
              <div style={{fontSize:40,marginBottom:12}}>📰</div>
              <div style={{color:T.text,fontSize:15,fontWeight:600,marginBottom:8}}>Your feed is empty</div>
              <div style={{color:T.muted,fontSize:13}}>Follow other anglers to see their catches here.</div>
            </div>
          :<div style={{display:"flex",flexDirection:"column",gap:10}}>
            {feedCatches.map(c=>{
              const sp=SPECIES[c.species]||{};
              const fu=c._user;
              const rank=getRank(calcScore(DB.catches[fu?.id]||[]));
              return(
                <div key={c.id+fu?.id} style={{background:T.card,border:`1px solid ${isTrophy(c)?sp.color||T.accentC:T.border}`,borderRadius:14,padding:"14px 16px",display:"flex",gap:14,alignItems:"flex-start"}}>
                  <FishSVG species={c.species} size={56}/>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{color:T.accent,fontWeight:700,fontSize:14}}>{fu?.username||"Angler"}</span>
                      <span style={{color:rank.color,fontSize:10}}>{rank.icon}</span>
                      {isTrophy(c)&&<Pill color={T.accentC} small>🏆 Trophy</Pill>}
                      {sp.rare&&<Pill color={T.accentE} small>⭐ Rare</Pill>}
                    </div>
                    <div style={{color:sp.color||T.accent,fontWeight:700,fontSize:13,marginBottom:2}}>{c.species}</div>
                    <div style={{color:T.muted,fontSize:12}}>{c.weight} lbs · {c.length}" · {c.bait||"—"}</div>
                    <div style={{color:T.muted,fontSize:11,marginTop:2}}>{c.location} · {c.date}</div>
                    {c.notes&&<div style={{color:T.dim,fontSize:11,fontStyle:"italic",marginTop:4}}>"{c.notes.slice(0,80)}"</div>}
                  </div>
                </div>
              );
            })}
          </div>
      )}

      {tab==="following"&&(
        friends.length===0
          ?<div style={{textAlign:"center",padding:"48px 0"}}>
              <div style={{fontSize:40,marginBottom:12}}>✅</div>
              <div style={{color:T.text,fontSize:15,fontWeight:600,marginBottom:8}}>Not following anyone yet</div>
              <div style={{color:T.muted,fontSize:13}}>Go to Discover to find anglers to follow.</div>
            </div>
          :<div style={{display:"flex",flexDirection:"column",gap:10}}>
            {friends.map(fid=>{
              const fu=DB.users.find(u=>u.id===fid);
              if(!fu)return null;
              const fc=DB.catches[fid]||[];
              const rank=getRank(calcScore(fc));
              const lastC=fc.sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0];
              return(
                <div key={fid} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"14px 18px",display:"flex",gap:14,alignItems:"center"}}>
                  <div style={{width:48,height:48,borderRadius:"50%",background:`rgba(${rgb(rank.color)},.15)`,border:`2px solid ${rank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:700,color:rank.color,flexShrink:0}}>
                    {fu.profilePic?<img src={fu.profilePic} alt="" style={{width:48,height:48,borderRadius:"50%",objectFit:"cover"}}/>:initials(fu.username)}
                  </div>
                  <div style={{flex:1}}>
                    <div style={{color:T.text,fontWeight:700,fontSize:14}}>{fu.username} <span style={{color:rank.color,fontSize:11}}>{rank.icon} {rank.name}</span></div>
                    <div style={{color:T.muted,fontSize:12}}>{fu.location||""}</div>
                    <div style={{color:T.muted,fontSize:11,marginTop:2}}>{fc.length} catches · {calcScore(fc).toLocaleString()} pts</div>
                    {lastC&&<div style={{color:T.dim,fontSize:10,marginTop:2}}>Last: {lastC.species} {lastC.weight}lbs · {lastC.date}</div>}
                  </div>
                  <button onClick={()=>unfollow(fid)} style={{background:"rgba(255,107,107,.08)",border:"1px solid rgba(255,107,107,.2)",color:T.danger,borderRadius:8,padding:"6px 14px",fontSize:11,cursor:"pointer",fontWeight:600,flexShrink:0}}>Unfollow</button>
                </div>
              );
            })}
          </div>
      )}

      {tab==="discover"&&(
        <>
          <div style={{position:"relative",marginBottom:14}}>
            <input value={searchQ} onChange={e=>setSearchQ(e.target.value)} placeholder="Search anglers by name or location…" style={{...ISX,paddingLeft:36}}/>
            <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",color:T.muted,fontSize:14}}>🔍</span>
            {searchQ&&<button onClick={()=>setSearchQ("")} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:T.muted,cursor:"pointer"}}>✕</button>}
          </div>
          {filtered.length===0
            ?<div style={{textAlign:"center",padding:"32px 0",color:T.muted}}>No anglers found.</div>
            :<div style={{display:"flex",flexDirection:"column",gap:10}}>
              {filtered.slice(0,30).map(fu=>{
                const fc=DB.catches[fu.id]||[];
                const rank=getRank(calcScore(fc));
                const topSp=Object.entries(fc.reduce((a,c)=>{a[c.species]=(a[c.species]||0)+1;return a;},{})).sort((a,b)=>b[1]-a[1])[0];
                return(
                  <div key={fu.id} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"14px 18px",display:"flex",gap:14,alignItems:"center"}}>
                    <div style={{width:48,height:48,borderRadius:"50%",background:`rgba(${rgb(rank.color)},.15)`,border:`2px solid ${rank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:700,color:rank.color,flexShrink:0}}>
                      {fu.profilePic?<img src={fu.profilePic} alt="" style={{width:48,height:48,borderRadius:"50%",objectFit:"cover"}}/>:initials(fu.username)}
                    </div>
                    <div style={{flex:1}}>
                      <div style={{color:T.text,fontWeight:700,fontSize:14}}>{fu.username} <span style={{color:rank.color,fontSize:11}}>{rank.icon}</span></div>
                      <div style={{color:T.muted,fontSize:12}}>{fu.location||fu.province||""}</div>
                      <div style={{color:T.muted,fontSize:11,marginTop:2}}>{fc.length} catches{topSp?` · mostly ${topSp[0]}`:""}</div>
                    </div>
                    <button onClick={()=>follow(fu.id)} style={{background:`linear-gradient(135deg,${T.accentD},#008844)`,color:"#000",border:"none",borderRadius:8,padding:"7px 16px",fontSize:11,cursor:"pointer",fontWeight:700,flexShrink:0}}>+ Follow</button>
                  </div>
                );
              })}
            </div>
          }
        </>
      )}
    </div>
  );
}

function NotificationsPage({user, catches, trips, setUser, onNav}){
  const[tab,setTab]=useState("reminders");
  const[socialNotifs,setSocialNotifs]=useState(
    [...(DB.notifications[user.id]||[])].sort((a,b)=>b.ts.localeCompare(a.ts))
  );
  const[reminders,setReminders]=useState(()=>generateReminders(user,catches,trips||[]));
  const[dismissed,setDismissed]=useState(new Set());

  const unreadSocial=socialNotifs.filter(n=>!n.read).length;
  const unreadReminders=reminders.filter(r=>!dismissed.has(r.id)).length;
  const totalUnread=unreadSocial+unreadReminders;

  function markSocialRead(id){
    const n=(DB.notifications[user.id]||[]).find(x=>x.id===id);
    if(n)n.read=true;
    setSocialNotifs([...(DB.notifications[user.id]||[])]);
  }
  function markAllSocialRead(){
    (DB.notifications[user.id]||[]).forEach(n=>n.read=true);
    setSocialNotifs([...(DB.notifications[user.id]||[])]);
    const idx=DB.users.findIndex(u=>u.id===user.id);
    setUser({...DB.users[idx]});
  }
  function clearSocial(){
    DB.notifications[user.id]=[];
    setSocialNotifs([]);
  }
  function dismissReminder(id){setDismissed(s=>new Set([...s,id]));}
  function refreshReminders(){setReminders(generateReminders(user,catches,trips||[]));setDismissed(new Set());}

  const activeReminders=reminders.filter(r=>!dismissed.has(r.id));

  return(
    <div>
      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{color:T.text,fontSize:18,fontWeight:700}}>🔔 Notifications</div>
          <div style={{color:T.muted,fontSize:12,marginTop:2}}>Smart reminders, season alerts, condition windows, and social activity</div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={refreshReminders} style={{background:T.card,border:`1px solid ${T.border}`,color:T.muted,borderRadius:10,padding:"7px 14px",fontSize:11,cursor:"pointer"}}>↻ Refresh</button>
          {tab==="social"&&unreadSocial>0&&<PBtn onClick={markAllSocialRead} style={{padding:"7px 14px",fontSize:11}}>Mark All Read</PBtn>}
          {tab==="social"&&socialNotifs.length>0&&<GBtn onClick={clearSocial} style={{padding:"7px 14px",fontSize:11}}>Clear All</GBtn>}
        </div>
      </div>

      {/* Tabs */}
      <div style={{display:"flex",gap:8,marginBottom:20}}>
        {[["reminders","🧠 Smart Reminders",unreadReminders],["social","👥 Social Activity",unreadSocial]].map(([t,l,cnt])=>(
          <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?`linear-gradient(135deg,${T.accent},#0099cc)`:T.card,color:tab===t?"#000":T.muted,border:`1px solid ${T.border}`,borderRadius:10,padding:"9px 20px",fontSize:13,cursor:"pointer",fontWeight:tab===t?700:400,display:"flex",alignItems:"center",gap:8}}>
            {l}
            {cnt>0&&<span style={{background:tab===t?"rgba(0,0,0,.2)":T.danger,color:"#fff",borderRadius:"50%",width:18,height:18,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700}}>{cnt}</span>}
          </button>
        ))}
      </div>

      {/* ══ SMART REMINDERS ══ */}
      {tab==="reminders"&&(
        <div>
          {activeReminders.length===0?(
            <div style={{textAlign:"center",padding:"60px 0"}}>
              <div style={{fontSize:48,marginBottom:12}}>✅</div>
              <div style={{color:T.text,fontSize:16,fontWeight:600,marginBottom:8}}>All caught up!</div>
              <div style={{color:T.muted,fontSize:13,marginBottom:20}}>No reminders right now. Keep logging catches and we'll surface insights as your data grows.</div>
              <GBtn onClick={refreshReminders}>↻ Check Again</GBtn>
            </div>
          ):(
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              {activeReminders.map((r,i)=>{
                const style=NOTIF_TYPE_STYLE[r.type]||NOTIF_TYPE_STYLE.nudge;
                return(
                  <div key={r.id} className="anim-fade-up" style={{animationDelay:`${i*.05}s`,opacity:0,
                    background:style.bg,border:`1px solid ${style.border}`,borderRadius:14,padding:"16px 18px",position:"relative"}}>
                    {/* Priority glow for high priority */}
                    {r.priority>=3&&<div style={{position:"absolute",top:0,left:0,right:0,height:2,background:`linear-gradient(90deg,transparent,${style.color},transparent)`,borderRadius:"14px 14px 0 0"}}/>}
                    <div style={{display:"flex",gap:14,alignItems:"flex-start"}}>
                      {/* Icon */}
                      <div style={{width:46,height:46,borderRadius:12,background:`rgba(${rgb(style.color||T.accent)},.15)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,flexShrink:0}}>{r.icon}</div>
                      {/* Content */}
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
                          <span style={{background:`rgba(${rgb(style.color||T.accent)},.12)`,color:style.color||T.accent,border:`1px solid ${style.border}`,borderRadius:6,padding:"1px 8px",fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em"}}>{style.label}</span>
                          {r.priority>=3&&<span style={{background:"rgba(255,107,107,.12)",color:T.danger,border:"1px solid rgba(255,107,107,.25)",borderRadius:6,padding:"1px 8px",fontSize:9,fontWeight:700}}>HIGH PRIORITY</span>}
                        </div>
                        <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:4,lineHeight:1.3}}>{r.title}</div>
                        <div style={{color:T.muted,fontSize:12,lineHeight:1.6,marginBottom:r.action?10:0}}>{r.body}</div>
                        {r.species&&(
                          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,background:`rgba(${rgb(SPECIES[r.species]?.color||T.accent)},.06)`,borderRadius:8,padding:"6px 10px",border:`1px solid ${SPECIES[r.species]?.color||T.accent}30`}}>
                            <FishSVG species={r.species} size={36}/>
                            <div>
                              <div style={{color:SPECIES[r.species]?.color||T.accent,fontWeight:700,fontSize:12}}>{r.species}</div>
                              <div style={{color:T.dim,fontSize:10}}>{SPECIES[r.species]?.bestTime||""}</div>
                            </div>
                          </div>
                        )}
                        {r.action&&(
                          <div style={{display:"flex",gap:8}}>
                            <button onClick={()=>onNav&&onNav(r.nav||"dashboard")} style={{background:`linear-gradient(135deg,${style.color||T.accent},${style.color||T.accent}99)`,color:"#000",border:"none",borderRadius:8,padding:"7px 16px",fontWeight:700,fontSize:11,cursor:"pointer"}}>
                              {r.action} →
                            </button>
                            <button onClick={()=>dismissReminder(r.id)} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.dim,borderRadius:8,padding:"7px 12px",fontSize:11,cursor:"pointer"}}>Dismiss</button>
                          </div>
                        )}
                      </div>
                      {/* Dismiss X */}
                      <button onClick={()=>dismissReminder(r.id)} style={{background:"none",border:"none",color:T.dim,cursor:"pointer",fontSize:16,flexShrink:0,padding:"0 4px"}}>✕</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Season calendar preview */}
          <div style={{marginTop:24}}>
            <div style={{color:T.text,fontWeight:700,fontSize:14,marginBottom:12}}>📅 Upcoming Season Dates for {PROVINCES.find(p=>p.code===user.province)?.name||user.province}</div>
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {FISHING_SEASONS.filter(s=>s.province.includes(user.province||"MB")).slice(0,6).map((s,i)=>{
                const now2=new Date("2026-05-13");
                const openerDate=new Date(now2.getFullYear(),s.startMM-1,s.startDD);
                const daysTo=Math.floor((openerDate-now2)/86400000);
                const isOpen=daysTo<=0&&daysTo>-30;
                const isPast=daysTo<-30;
                const info=SPECIES[s.species]||{};
                return(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:12,background:T.card,border:`1px solid ${isOpen?"rgba(6,255,165,.3)":T.border}`,borderRadius:10,padding:"10px 14px"}}>
                    <div style={{fontSize:22,flexShrink:0}}>{s.icon}</div>
                    <div style={{flex:1}}>
                      <div style={{color:isOpen?T.accentD:T.text,fontWeight:600,fontSize:13}}>{s.name}</div>
                      <div style={{color:T.muted,fontSize:11,marginTop:1}}>{s.tip.slice(0,70)}…</div>
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <div style={{color:isOpen?T.accentD:isPast?"#555":T.accentC,fontWeight:700,fontSize:12}}>
                        {isOpen?"🟢 OPEN NOW":isPast?"Passed":`${daysTo}d`}
                      </div>
                      <div style={{color:info.color||T.accent,fontSize:10,marginTop:2}}>{s.species}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══ SOCIAL ACTIVITY ══ */}
      {tab==="social"&&(
        <div>
          {socialNotifs.length===0?(
            <div style={{textAlign:"center",padding:"60px 0"}}>
              <div style={{fontSize:48,marginBottom:12}}>👥</div>
              <div style={{color:T.text,fontSize:16,fontWeight:600,marginBottom:8}}>No social activity yet</div>
              <div style={{color:T.muted,fontSize:13}}>Follow other anglers to get notified when they land trophy fish.</div>
            </div>
          ):(
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {socialNotifs.map(n=>{
                const sp=SPECIES[n.species]||{};
                const fu=DB.users.find(u=>u.id===n.fromUid);
                const fRank=getRank(calcScore(DB.catches[n.fromUid]||[]));
                return(
                  <div key={n.id} onClick={()=>markSocialRead(n.id)}
                    style={{background:n.read?T.card:`linear-gradient(135deg,${T.card},#1a2a1a)`,border:`1px solid ${n.read?T.border:T.accentC+"60"}`,borderRadius:14,padding:"14px 18px",cursor:"pointer",transition:"all .15s",position:"relative"}}>
                    {!n.read&&<div style={{position:"absolute",top:14,right:14,width:8,height:8,borderRadius:"50%",background:T.accentC,boxShadow:glowBox(T.accentC,.6)}}/>}
                    <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
                      <div style={{flexShrink:0}}>
                        {fu?.profilePic
                          ?<img src={fu.profilePic} alt="" style={{width:44,height:44,borderRadius:"50%",objectFit:"cover",border:`2px solid ${fRank.color}`}}/>
                          :<div style={{width:44,height:44,borderRadius:"50%",background:`rgba(${rgb(fRank.color)},.2)`,border:`2px solid ${fRank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:700,color:fRank.color}}>{initials(n.fromName)}</div>
                        }
                      </div>
                      <div style={{flex:1}}>
                        <div style={{marginBottom:6}}>
                          <span style={{color:T.accent,fontWeight:700,fontSize:14}}>{n.fromName}</span>
                          <span style={{color:T.muted}}> just landed a </span>
                          <span style={{color:T.accentC,fontWeight:700}}>🏆 Trophy {n.species}</span>
                          <span style={{color:T.muted}}> weighing </span>
                          <span style={{color:T.text,fontWeight:700}}>{n.weight} lbs!</span>
                        </div>
                        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4}}>
                          <FishSVG species={n.species} size={50}/>
                          <div style={{background:`rgba(${rgb(sp.color||T.accentC)},.1)`,border:`1px solid ${sp.color||T.accentC}40`,borderRadius:10,padding:"8px 14px"}}>
                            <div style={{color:sp.color||T.accentC,fontWeight:700,fontSize:14}}>{n.species}</div>
                            <div style={{color:T.muted,fontSize:12}}>{n.weight} lbs · {n.date}</div>
                            <div style={{color:T.muted,fontSize:10,marginTop:2}}>Trophy threshold: {SPECIES[n.species]?.minWeightTrophy||"?"} lbs</div>
                          </div>
                        </div>
                        <div style={{color:T.muted,fontSize:10}}>{n.ts?.slice(0,16).replace("T"," at ")||n.date}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function App(){
  const[user,setUser]=useState(null);
  const[catches,setCatches]=useState([]);
  const[nav,setNav]=useState("dashboard");
  const[loginToast,setLoginToast]=useState("");
  const[achQueue,setAchQueue]=useState([]);
  const[trips,setTrips]=useState([]);
  const[notifCount,setNotifCount]=useState(0);
  const[storageReady,setStorageReady]=useState(false);
  const[loadingUser,setLoadingUser]=useState(false);
  const[lastSaved,setLastSaved]=useState(null);
  useEffect(()=>{
    if(user&&storageReady){
      scheduleSave(user);
      setTimeout(()=>setLastSaved(new Date()),1200);
    }
  },[catches]);
  const[xpAnim,setXpAnim]=useState(null);       // {amount,color}
  const[showConfetti,setShowConfetti]=useState(false);
  const[rankUpAnim,setRankUpAnim]=useState(null); // rank object
  const[unlockAnim,setUnlockAnim]=useState(null); // {icon,name}

  function onAchievement(ach){setAchQueue(q=>[...q,ach]);}
  function dismissAch(){setAchQueue(q=>q.slice(1));}

  async function handleLogin(u){
    // Load latest data from storage for this user
    setLoadingUser&&setLoadingUser(true);
    try {
      const fresh = await loadUser(u.id);
      if (fresh) u = fresh;
    } catch(e) {}
    setLoadingUser&&setLoadingUser(false);
    setStorageReady(true);
    const today=new Date().toISOString().slice(0,10);
    const idx=DB.users.findIndex(x=>x.id===u.id);
    let toast="";
    if(DB.users[idx].lastLogin!==today){
      const coins=5;
      DB.users[idx].coins=(DB.users[idx].coins||0)+coins;
      const yest=new Date(Date.now()-86400000).toISOString().slice(0,10);
      DB.users[idx].loginStreak=DB.users[idx].lastLogin===yest?(DB.users[idx].loginStreak||0)+1:1;
      DB.users[idx].lastLogin=today;
      toast=`Daily login reward: +${coins} 🪙 · 🔥 ${DB.users[idx].loginStreak}-day streak!`;
    }
    const updated={...DB.users[idx]};
    setUser(updated);
    setCatches([...(DB.catches[updated.id]||[])]);
    scheduleSave(DB.users[DB.users.findIndex(x=>x.id===updated.id)]);
    setNav("dashboard");
    if(toast){setLoginToast(toast);setTimeout(()=>setLoginToast(""),6000);}

    const c=DB.catches[updated.id]||[];
    ACHIEVEMENTS.forEach(ach=>{
      if((DB.users[idx].achievements||[]).includes(ach.id))return;
      if(ach.check(c,DB.users[idx])){
        DB.users[idx].achievements=[...(DB.users[idx].achievements||[]),ach.id];
        DB.users[idx].coins+=ach.coins;
      }
    });
    setUser({...DB.users[idx]});
    setNotifCount((DB.notifications[DB.users[idx].id]||[]).filter(n=>!n.read).length + Math.min(3,1)); // +1 for smart reminders
    setTrips([...(DB.trips[DB.users[idx].id]||[])]);
  }
  function handleLogout(){setUser(null);setCatches([]);setNav("dashboard");setLoginToast("");setNotifCount(0);setTrips([]);}
  const prevScore=useRef(0);
  function checkRankUp(newCatches,updatedUser){
    const oldScore=prevScore.current;
    const newScore=calcScore(newCatches);
    const oldRank=getRank(oldScore);
    const newRank=getRank(newScore);
    if(newRank.name!==oldRank.name&&newScore>oldScore){
      setRankUpAnim(newRank);
      setShowConfetti(true);
    }
    prevScore.current=newScore;
  }
  function handleUpdate(u){
    setUser(u);
    scheduleSave(u);
    setTimeout(()=>setLastSaved(new Date()),900);
  }

  if(!user)return <AuthScreen onLogin={handleLogin}/>;
  if(loadingUser)return(
    <div style={{background:T.bg,minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:16}}>
      <div style={{fontSize:48,animation:"spin 1s linear infinite",display:"inline-block"}}>⟳</div>
      <div style={{color:T.accent,fontWeight:700,fontSize:16}}>Loading your data…</div>
      <div style={{color:T.muted,fontSize:13}}>Syncing your catches, trips and achievements</div>
    </div>
  );

  const score=calcScore(catches);
  const rank=getRank(score);

  const navGroups=[
    {label:"MAIN",items:[
      {id:"dashboard",label:"Dashboard",icon:"📊"},
      {id:"log",label:"Catch Log",icon:"🎣"},
      {id:"analytics",label:"Analytics",icon:"📈"},
    ]},
    {label:"FISHING",items:[
      {id:"species",label:"My Species",icon:"🐟"},
      {id:"encyclopedia",label:"Encyclopedia",icon:"📖"},
      {id:"regulations",label:"Regulations",icon:"📋"},
      {id:"master",label:"Master Angler",icon:"👑"},
      {id:"trips",label:"Trip Reports",icon:"📓"},
      {id:"catchmap",label:"Catch Map",icon:"🗺️"},
      {id:"fishid",label:"AI Fish ID",icon:"🤖"},
    ]},
    {label:"COMPETE",items:[
      {id:"ranks",label:"Ranks",icon:"🏅"},
      {id:"social",label:"Friends",icon:"👥"},
      {id:"leaderboard",label:"Leaderboard",icon:"🏆"},
      {id:"shop",label:"Shop",icon:"🛒"},
    ]},
    {label:"ACCOUNT",items:[
      {id:"notifications",label:"Notifications",icon:"🔔"},
      {id:"profile",label:"Profile",icon:"👤"},
    ]},
  ];

  return(
    <div style={{background:T.bg,minHeight:"100vh",fontFamily:"'Segoe UI',system-ui,sans-serif",color:T.text,display:"flex"}}>
      {/* Animation layer */}
      {achQueue.length>0&&<AchievementPopup achievement={achQueue[0]} onClose={dismissAch}/>}
      {xpAnim&&<XPFloat amount={xpAnim.amount} color={xpAnim.color} onDone={()=>setXpAnim(null)}/>}
      {showConfetti&&<ConfettiBurst onDone={()=>setShowConfetti(false)}/>}
      {rankUpAnim&&(<>
        <ConfettiBurst onDone={()=>{}}/>
        <RankUpBanner rank={rankUpAnim} onDone={()=>setRankUpAnim(null)}/>
      </>)}
      {unlockAnim&&<UnlockReveal icon={unlockAnim.icon} name={unlockAnim.name} onDone={()=>setUnlockAnim(null)}/>}

      {/* Sidebar */}
      <div style={{width:218,minHeight:"100vh",background:T.sidebar,borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",flexShrink:0,position:"sticky",top:0,height:"100vh",overflowY:"auto"}}>
        <div style={{padding:"18px 16px 14px",borderBottom:`1px solid ${T.border}`}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:10,background:`linear-gradient(135deg,${T.accent},#0055ff)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,boxShadow:glowBox(T.accent,.5)}}>🎣</div>
            <div>
              <div style={{color:T.accent,fontWeight:800,fontSize:14,letterSpacing:".03em",lineHeight:1,textShadow:`0 0 12px rgba(${rgb(T.accent)},.5)`}}>REELNORTH</div>
              <div style={{color:T.dim,fontSize:9,letterSpacing:".15em",textTransform:"uppercase"}}>ANGLER</div>
            </div>
          </div>
        </div>
        <nav style={{flex:1,padding:"10px 8px"}}>
          {navGroups.map(g=>(
            <div key={g.label} style={{marginBottom:18}}>
              <div style={{color:T.dim,fontSize:9,fontWeight:800,letterSpacing:".16em",padding:"0 8px",marginBottom:6}}>{g.label}</div>
              {g.items.map(item=>{
                const active=nav===item.id;
                return(
                  <button key={item.id} onClick={()=>setNav(item.id)} style={{width:"100%",textAlign:"left",display:"flex",alignItems:"center",gap:9,background:active?`rgba(${rgb(T.accent)},.1)`:"transparent",border:`1px solid ${active?T.accent+"50":"transparent"}`,color:active?T.accent:T.muted,borderRadius:10,padding:"8px 10px",fontSize:13,cursor:"pointer",fontWeight:active?700:400,marginBottom:2,boxShadow:active?glowBox(T.accent,.15):"none",transition:"all .18s cubic-bezier(.22,1,.36,1)"}}>
                    <span style={{fontSize:14}}>{item.icon}</span>{item.label}{item.id==="notifications"&&notifCount>0&&<span style={{marginLeft:"auto",background:T.danger,color:"#fff",borderRadius:"50%",width:16,height:16,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700}}>{notifCount}</span>}
                    {active&&<div style={{marginLeft:"auto",width:5,height:5,borderRadius:"50%",background:T.accent,boxShadow:glowBox(T.accent)}}/>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        {/* User footer */}
        <div style={{padding:"12px 14px",borderTop:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:10,position:"relative",overflow:"hidden"}}>
          <div style={{position:"relative"}}>
            {user.profilePic?<img src={user.profilePic} alt="" style={{width:34,height:34,borderRadius:"50%",objectFit:"cover",border:`1px solid ${rank.color}`}}/>:<div style={{width:34,height:34,borderRadius:"50%",background:`rgba(${rgb(rank.color)},.2)`,border:`1px solid ${rank.color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:rank.color}}>{initials(user.username)}</div>}
            <div style={{position:"absolute",bottom:0,right:0,width:9,height:9,background:T.accentD,borderRadius:"50%",border:`2px solid ${T.sidebar}`}}/>
          </div>
          <div style={{flex:1,overflow:"hidden"}}>
            <div style={{color:T.text,fontSize:11,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{user.username}</div>
            <div style={{color:rank.color,fontSize:9}}>{rank.icon} {rank.name}</div>
          </div>
        </div>
      </div>

      {/* Main */}
      <div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0}}>
        {/* Slogan Billboard */}
        <SloganBanner/>
        {/* Top bar */}
        <div style={{background:T.sidebar,borderBottom:`1px solid ${T.border}`,padding:"0 22px",height:56,display:"flex",alignItems:"center",gap:14,flexShrink:0,position:"sticky",top:0,zIndex:10}}>
          <div style={{flex:1,maxWidth:280,background:T.bg,border:`1px solid ${T.border}`,borderRadius:10,padding:"6px 12px",display:"flex",alignItems:"center",gap:7}}>
            <span style={{color:T.dim,fontSize:13}}>🔍</span><span style={{color:T.dim,fontSize:12}}>Search…</span>
          </div>
          <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:12}}>
            {lastSaved&&<div title={`Last saved ${lastSaved.toLocaleTimeString()}`} style={{display:"flex",alignItems:"center",gap:4,background:"rgba(6,255,165,.08)",border:"1px solid rgba(6,255,165,.2)",borderRadius:6,padding:"3px 8px",fontSize:10,color:T.accentD,cursor:"default"}}>
              ☁️ Saved
            </div>}
            <Coin n={user.coins}/>
            <div onClick={()=>setNav("notifications")} style={{position:"relative",cursor:"pointer",width:34,height:34,background:T.card,border:`1px solid ${T.border}`,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>
              🔔
              {notifCount>0&&<div style={{position:"absolute",top:-4,right:-4,background:T.danger,color:"#fff",borderRadius:"50%",width:16,height:16,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700}}>{notifCount}</div>}
            </div>
            <Pill color={T.accentB}>🔥 {user.loginStreak||0}</Pill>
            <AvatarSVG av={user.avatar||{}} size={30} showRod={false}/>
            <div style={{borderLeft:`1px solid ${T.border}`,paddingLeft:12,display:"flex",alignItems:"center",gap:6}}>
              <div style={{color:T.text,fontSize:12,fontWeight:700}}>{user.username}</div>
              <div style={{color:rank.color,fontSize:10,fontWeight:600}}>{rank.name}</div>
            </div>
          </div>
        </div>
        {/* Content */}
        <div style={{flex:1,overflowY:"auto",padding:"22px 26px 48px",position:"relative"}}>

          <div style={{position:"relative",zIndex:1}}>
          {nav==="dashboard"   &&<Dashboard user={user} catches={catches} onNav={setNav} toast={loginToast}/>}
          {nav==="log"         &&<CatchLog catches={catches} setCatches={setCatches} userId={user.id} user={user} setUser={setUser} onAchievement={onAchievement} onXP={(amt,c)=>setXpAnim({amount:amt,color:c})} onCatchSaved={(nc,uc)=>{checkRankUp(DB.catches[user.id]||[],uc);setCatches([...(DB.catches[user.id]||[])]);scheduleSave(user);}}/>}
          {nav==="analytics"   &&<AnalyticsPage catches={catches}/>}
          {nav==="species"     &&<SpeciesCatalog catches={catches}/>}
          {nav==="encyclopedia"&&<SpeciesEncyclopedia species={SPECIES} province={user.province}/>}
          {nav==="master"      &&<MasterAnglerPage user={user} catches={catches}/>}
          {nav==="regulations"  &&<ProvinceRegulations province={user.province||"MB"} userProvince={user.province}/>}
          {nav==="ranks"       &&<RanksPage catches={catches}/>}
          {nav==="social"      &&<SocialPage user={user} setUser={setUser} currentCatches={catches}/>}
          {nav==="trips"       &&<TripReportsPage user={user} catches={catches} setUser={setUser}/>}
          {nav==="catchmap"    &&<CatchMapPage catches={catches} user={user}/>}
          {nav==="fishid"      &&<FishIDPage user={user} catches={catches} setCatches={setCatches} onAchievement={onAchievement} setNav={setNav}/>}
          {nav==="notifications"&&<NotificationsPage user={user} catches={catches} trips={DB.trips[user.id]||[]} setUser={setUser} onNav={setNav}/>}
          {nav==="leaderboard" &&<LeaderboardPage currentUser={user}/>}
          {nav==="shop"        &&<ShopPage user={user} setUser={setUser}/>}
          {nav==="profile"     &&<ProfilePage user={user} catches={catches} onLogout={handleLogout} onUpdate={handleUpdate}/>}
          </div>
        </div>
      </div>
    </div>
  );
}
