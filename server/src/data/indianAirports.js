/**
 * Pan-India Domestic & International Airports Directory
 * Maps major gateway airports (such as Madurai IXM, Trivandrum TRV, Coimbatore CJB, Trichy TRZ)
 * to nearby non-airport feeder cities with onward AbhiBus connectivity and transfer buffers.
 */

export const INDIAN_AIRPORTS = [
  // Tamil Nadu & Puducherry
  {
    code: 'MAA',
    name: 'Chennai International Airport',
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 12.9941,
    lng: 80.1709,
    busHubCity: 'Chennai',
    busStandName: 'Koyambedu / Kilambakkam Bus Terminus',
    airportToBusBufferMins: 90,
    gatewayDestinations: [
      { city: 'Puducherry', distanceKm: 150, estBusMinutes: 195 },
      { city: 'Vellore', distanceKm: 130, estBusMinutes: 165 },
      { city: 'Tirupati', distanceKm: 135, estBusMinutes: 180 },
      { city: 'Villupuram', distanceKm: 165, estBusMinutes: 210 }
    ]
  },
  {
    code: 'IXM',
    name: 'Madurai Airport',
    city: 'Madurai',
    state: 'Tamil Nadu',
    lat: 9.8345,
    lng: 78.0934,
    busHubCity: 'Madurai',
    busStandName: 'Mattuthavani (MGR) Integrated Bus Terminus',
    airportToBusBufferMins: 90,
    gatewayDestinations: [
      { city: 'Tirunelveli', distanceKm: 160, estBusMinutes: 165 },
      { city: 'Tuticorin', distanceKm: 145, estBusMinutes: 155 },
      { city: 'Nagercoil', distanceKm: 240, estBusMinutes: 255 },
      { city: 'Kovilpatti', distanceKm: 100, estBusMinutes: 110 },
      { city: 'Dindigul', distanceKm: 75, estBusMinutes: 90 },
      { city: 'Virudhunagar', distanceKm: 50, estBusMinutes: 65 }
    ]
  },
  {
    code: 'TCR',
    name: 'Tuticorin (Thoothukudi) Airport',
    city: 'Tuticorin',
    state: 'Tamil Nadu',
    lat: 8.7242,
    lng: 78.0258,
    busHubCity: 'Tuticorin',
    busStandName: 'Tuticorin New Bus Stand / Vagaikulam Highway Stop',
    airportToBusBufferMins: 60,
    gatewayDestinations: [
      { city: 'Tirunelveli', distanceKm: 35, estBusMinutes: 50 },
      { city: 'Tiruchendur', distanceKm: 42, estBusMinutes: 60 },
      { city: 'Kovilpatti', distanceKm: 65, estBusMinutes: 80 },
      { city: 'Nagercoil', distanceKm: 125, estBusMinutes: 150 }
    ]
  },
  {
    code: 'CJB',
    name: 'Coimbatore International Airport',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    lat: 11.03,
    lng: 77.0434,
    busHubCity: 'Coimbatore',
    busStandName: 'Gandhipuram / Singanallur Bus Terminus',
    airportToBusBufferMins: 85,
    gatewayDestinations: [
      { city: 'Tiruppur', distanceKm: 45, estBusMinutes: 65 },
      { city: 'Erode', distanceKm: 95, estBusMinutes: 115 },
      { city: 'Ooty', distanceKm: 88, estBusMinutes: 180 },
      { city: 'Palakkad', distanceKm: 60, estBusMinutes: 85 },
      { city: 'Pollachi', distanceKm: 48, estBusMinutes: 70 }
    ]
  },
  {
    code: 'TRZ',
    name: 'Tiruchirappalli International Airport',
    city: 'Tiruchirappalli',
    state: 'Tamil Nadu',
    lat: 10.7654,
    lng: 78.7097,
    busHubCity: 'Tiruchirappalli',
    busStandName: 'Trichy Central Bus Stand',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Thanjavur', distanceKm: 58, estBusMinutes: 75 },
      { city: 'Kumbakonam', distanceKm: 95, estBusMinutes: 120 },
      { city: 'Karur', distanceKm: 82, estBusMinutes: 105 },
      { city: 'Pudukkottai', distanceKm: 52, estBusMinutes: 65 }
    ]
  },
  {
    code: 'SXV',
    name: 'Salem Airport',
    city: 'Salem',
    state: 'Tamil Nadu',
    lat: 11.7833,
    lng: 78.0656,
    busHubCity: 'Salem',
    busStandName: 'Salem New Bus Stand',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Erode', distanceKm: 65, estBusMinutes: 80 },
      { city: 'Namakkal', distanceKm: 55, estBusMinutes: 70 },
      { city: 'Dharmapuri', distanceKm: 68, estBusMinutes: 85 }
    ]
  },

  // Kerala
  {
    code: 'TRV',
    name: 'Thiruvananthapuram International Airport',
    city: 'Thiruvananthapuram',
    state: 'Kerala',
    lat: 8.4821,
    lng: 76.9201,
    busHubCity: 'Thiruvananthapuram',
    busStandName: 'Thampanoor KSRTC Central Bus Terminal',
    airportToBusBufferMins: 85,
    gatewayDestinations: [
      { city: 'Nagercoil', distanceKm: 72, estBusMinutes: 110 },
      { city: 'Kanyakumari', distanceKm: 90, estBusMinutes: 135 },
      { city: 'Tirunelveli', distanceKm: 155, estBusMinutes: 210 },
      { city: 'Kollam', distanceKm: 65, estBusMinutes: 95 }
    ]
  },
  {
    code: 'COK',
    name: 'Cochin International Airport (Nedumbassery)',
    city: 'Kochi',
    state: 'Kerala',
    lat: 10.152,
    lng: 76.4019,
    busHubCity: 'Kochi',
    busStandName: 'Vyttila Mobility Hub / Aluva Bus Stand',
    airportToBusBufferMins: 90,
    gatewayDestinations: [
      { city: 'Thrissur', distanceKm: 55, estBusMinutes: 75 },
      { city: 'Munnar', distanceKm: 110, estBusMinutes: 210 },
      { city: 'Alappuzha', distanceKm: 82, estBusMinutes: 115 },
      { city: 'Kottayam', distanceKm: 88, estBusMinutes: 125 }
    ]
  },
  {
    code: 'CCJ',
    name: 'Calicut International Airport (Karipur)',
    city: 'Kozhikode',
    state: 'Kerala',
    lat: 11.1368,
    lng: 75.9553,
    busHubCity: 'Kozhikode',
    busStandName: 'Kozhikode KSRTC Bus Terminal',
    airportToBusBufferMins: 85,
    gatewayDestinations: [
      { city: 'Malappuram', distanceKm: 28, estBusMinutes: 45 },
      { city: 'Palakkad', distanceKm: 115, estBusMinutes: 165 },
      { city: 'Thrissur', distanceKm: 105, estBusMinutes: 150 }
    ]
  },
  {
    code: 'CNN',
    name: 'Kannur International Airport',
    city: 'Kannur',
    state: 'Kerala',
    lat: 11.9186,
    lng: 75.5472,
    busHubCity: 'Kannur',
    busStandName: 'Kannur Central Bus Stand',
    airportToBusBufferMins: 80,
    gatewayDestinations: [
      { city: 'Kasaragod', distanceKm: 95, estBusMinutes: 130 },
      { city: 'Kozhikode', distanceKm: 92, estBusMinutes: 135 }
    ]
  },

  // Karnataka
  {
    code: 'BLR',
    name: 'Kempegowda International Airport',
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 13.1986,
    lng: 77.7066,
    busHubCity: 'Bengaluru',
    busStandName: 'Majestic / Madiwala / Electronic City Bus Hubs',
    airportToBusBufferMins: 105,
    gatewayDestinations: [
      { city: 'Mysuru', distanceKm: 180, estBusMinutes: 225 },
      { city: 'Hosur', distanceKm: 75, estBusMinutes: 105 },
      { city: 'Salem', distanceKm: 235, estBusMinutes: 270 },
      { city: 'Tirupati', distanceKm: 250, estBusMinutes: 300 }
    ]
  },
  {
    code: 'IXE',
    name: 'Mangaluru International Airport',
    city: 'Mangaluru',
    state: 'Karnataka',
    lat: 12.9613,
    lng: 74.8901,
    busHubCity: 'Mangaluru',
    busStandName: 'Mangaluru KSRTC Bejai Bus Stand',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Udupi', distanceKm: 58, estBusMinutes: 75 },
      { city: 'Manipal', distanceKm: 63, estBusMinutes: 85 },
      { city: 'Kasaragod', distanceKm: 55, estBusMinutes: 75 }
    ]
  },
  {
    code: 'HBX',
    name: 'Hubballi Airport',
    city: 'Hubballi',
    state: 'Karnataka',
    lat: 15.3617,
    lng: 75.0849,
    busHubCity: 'Hubballi',
    busStandName: 'Hubballi New Bus Stand',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Dharwad', distanceKm: 20, estBusMinutes: 35 },
      { city: 'Belagavi', distanceKm: 98, estBusMinutes: 115 }
    ]
  },

  // Telangana & Andhra Pradesh
  {
    code: 'HYD',
    name: 'Rajiv Gandhi International Airport (Shamshabad)',
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.2403,
    lng: 78.4294,
    busHubCity: 'Hyderabad',
    busStandName: 'MGBS / Gachibowli / Miyapur Bus Hubs',
    airportToBusBufferMins: 95,
    gatewayDestinations: [
      { city: 'Warangal', distanceKm: 165, estBusMinutes: 200 },
      { city: 'Karimnagar', distanceKm: 185, estBusMinutes: 225 },
      { city: 'Nizamabad', distanceKm: 195, estBusMinutes: 240 }
    ]
  },
  {
    code: 'VTZ',
    name: 'Visakhapatnam International Airport',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.7212,
    lng: 83.2245,
    busHubCity: 'Visakhapatnam',
    busStandName: 'Dwaraka Bus Station',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Vizianagaram', distanceKm: 55, estBusMinutes: 75 },
      { city: 'Rajahmundry', distanceKm: 190, estBusMinutes: 230 }
    ]
  },
  {
    code: 'VGA',
    name: 'Vijayawada International Airport (Gannavaram)',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    lat: 16.5304,
    lng: 80.7968,
    busHubCity: 'Vijayawada',
    busStandName: 'Pandit Nehru Bus Station (PNBS)',
    airportToBusBufferMins: 80,
    gatewayDestinations: [
      { city: 'Guntur', distanceKm: 52, estBusMinutes: 70 },
      { city: 'Eluru', distanceKm: 45, estBusMinutes: 60 },
      { city: 'Ongole', distanceKm: 165, estBusMinutes: 195 }
    ]
  },
  {
    code: 'TIR',
    name: 'Tirupati Airport (Renigunta)',
    city: 'Tirupati',
    state: 'Andhra Pradesh',
    lat: 13.6325,
    lng: 79.5433,
    busHubCity: 'Tirupati',
    busStandName: 'Tirupati Central Bus Station',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Nellore', distanceKm: 130, estBusMinutes: 160 },
      { city: 'Chittoor', distanceKm: 82, estBusMinutes: 105 },
      { city: 'Vellore', distanceKm: 118, estBusMinutes: 150 }
    ]
  },

  // Metro & North / West / East Hubs
  {
    code: 'DEL',
    name: 'Indira Gandhi International Airport',
    city: 'New Delhi',
    state: 'Delhi',
    lat: 28.5562,
    lng: 77.1,
    busHubCity: 'New Delhi',
    busStandName: 'Kashmere Gate ISBT / Anand Vihar ISBT',
    airportToBusBufferMins: 105,
    gatewayDestinations: [
      { city: 'Agra', distanceKm: 220, estBusMinutes: 240 },
      { city: 'Haridwar', distanceKm: 235, estBusMinutes: 285 },
      { city: 'Chandigarh', distanceKm: 260, estBusMinutes: 290 },
      { city: 'Jaipur', distanceKm: 270, estBusMinutes: 300 }
    ]
  },
  {
    code: 'BOM',
    name: 'Chhatrapati Shivaji Maharaj International Airport',
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.0896,
    lng: 72.8656,
    busHubCity: 'Mumbai',
    busStandName: 'Borivali / Dadar / Sion Bus Hubs',
    airportToBusBufferMins: 100,
    gatewayDestinations: [
      { city: 'Pune', distanceKm: 155, estBusMinutes: 195 },
      { city: 'Nashik', distanceKm: 165, estBusMinutes: 210 },
      { city: 'Surat', distanceKm: 280, estBusMinutes: 330 }
    ]
  },
  {
    code: 'PNQ',
    name: 'Pune International Airport (Lohegaon)',
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5822,
    lng: 73.9197,
    busHubCity: 'Pune',
    busStandName: 'Swargate / Wakad Bus Stand',
    airportToBusBufferMins: 85,
    gatewayDestinations: [
      { city: 'Kolhapur', distanceKm: 235, estBusMinutes: 270 },
      { city: 'Solapur', distanceKm: 250, estBusMinutes: 285 },
      { city: 'Aurangabad', distanceKm: 235, estBusMinutes: 275 }
    ]
  },
  {
    code: 'GOI',
    name: 'Goa International Airport (Dabolim)',
    city: 'Goa',
    state: 'Goa',
    lat: 15.3808,
    lng: 73.8314,
    busHubCity: 'Margao',
    busStandName: 'Kadamba Bus Terminus (Margao / Panjim)',
    airportToBusBufferMins: 80,
    gatewayDestinations: [
      { city: 'Belagavi', distanceKm: 155, estBusMinutes: 210 },
      { city: 'Kolhapur', distanceKm: 225, estBusMinutes: 300 }
    ]
  },
  {
    code: 'GOX',
    name: 'Manohar International Airport (Mopa)',
    city: 'Goa',
    state: 'Goa',
    lat: 15.7322,
    lng: 73.8683,
    busHubCity: 'Mapusa',
    busStandName: 'Mapusa Kadamba Bus Stand',
    airportToBusBufferMins: 80,
    gatewayDestinations: [
      { city: 'Kolhapur', distanceKm: 195, estBusMinutes: 260 },
      { city: 'Belagavi', distanceKm: 145, estBusMinutes: 195 }
    ]
  },
  {
    code: 'AMD',
    name: 'Sardar Vallabhbhai Patel International Airport',
    city: 'Ahmedabad',
    state: 'Gujarat',
    lat: 23.0772,
    lng: 72.6347,
    busHubCity: 'Ahmedabad',
    busStandName: 'Gita Mandir / Paldi Bus Terminus',
    airportToBusBufferMins: 85,
    gatewayDestinations: [
      { city: 'Vadodara', distanceKm: 112, estBusMinutes: 130 },
      { city: 'Rajkot', distanceKm: 215, estBusMinutes: 250 },
      { city: 'Udaipur', distanceKm: 260, estBusMinutes: 300 }
    ]
  },
  {
    code: 'CCU',
    name: 'Netaji Subhas Chandra Bose International Airport',
    city: 'Kolkata',
    state: 'West Bengal',
    lat: 22.6547,
    lng: 88.4467,
    busHubCity: 'Kolkata',
    busStandName: 'Esplanade / Karunamoyee Bus Terminus',
    airportToBusBufferMins: 95,
    gatewayDestinations: [
      { city: 'Durgapur', distanceKm: 170, estBusMinutes: 210 },
      { city: 'Kharagpur', distanceKm: 135, estBusMinutes: 175 }
    ]
  },
  {
    code: 'IXB',
    name: 'Bagdogra International Airport',
    city: 'Siliguri',
    state: 'West Bengal',
    lat: 26.6812,
    lng: 88.3286,
    busHubCity: 'Siliguri',
    busStandName: 'Tenzing Norgay Central Bus Terminus',
    airportToBusBufferMins: 75,
    gatewayDestinations: [
      { city: 'Darjeeling', distanceKm: 68, estBusMinutes: 165 },
      { city: 'Gangtok', distanceKm: 122, estBusMinutes: 240 }
    ]
  }
];

const AIRPORT_ALIASES = {
  madras: ['chennai'],
  bombay: ['mumbai'],
  calcutta: ['kolkata'],
  bangalore: ['bengaluru'],
  trivandrum: ['thiruvananthapuram'],
  cochin: ['kochi'],
  calicut: ['kozhikode'],
  mangalore: ['mangaluru'],
  trichy: ['tiruchirappalli'],
  thoothukudi: ['tuticorin'],
  hubli: ['hubballi'],
  vizag: ['visakhapatnam'],
  panjim: ['goa'],
  margao: ['goa'],
  mopa: ['goa'],
  bagdogra: ['siliguri']
};

const AIRPORT_BY_CODE = new Map(
  INDIAN_AIRPORTS.map((airport) => [airport.code.toUpperCase(), airport])
);

const INDEXED_AIRPORTS = INDIAN_AIRPORTS.map((airport) => {
  const codeLower = airport.code.toLowerCase();
  const nameLower = airport.name.toLowerCase();
  const cityLower = airport.city.toLowerCase();
  const stateLower = airport.state.toLowerCase();

  const matchingAliases = Object.entries(AIRPORT_ALIASES)
    .filter(([, targets]) => targets.includes(cityLower))
    .map(([alias]) => alias);

  return {
    airport,
    codeLower,
    nameLower,
    cityLower,
    stateLower,
    aliases: matchingAliases
  };
});

export function findAirportByCode(code) {
  if (!code) return null;
  return AIRPORT_BY_CODE.get(String(code).trim().toUpperCase()) || null;
}

export function searchAirports(query, limit = 20) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return INDIAN_AIRPORTS.slice(0, limit);

  const scored = [];

  for (const item of INDEXED_AIRPORTS) {
    let score = 0;

    if (item.codeLower === q) {
      score = 100;
    } else if (item.codeLower.startsWith(q)) {
      score = 85;
    } else if (item.cityLower.startsWith(q) || item.aliases.some((a) => a.startsWith(q))) {
      score = 75;
    } else if (item.nameLower.startsWith(q)) {
      score = 65;
    } else if (
      item.cityLower.includes(q) ||
      item.aliases.some((a) => a.includes(q)) ||
      item.nameLower.includes(q)
    ) {
      score = 50;
    } else if (item.codeLower.includes(q) || item.stateLower.includes(q)) {
      score = 35;
    }

    if (score > 0) {
      scored.push({ airport: item.airport, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.airport);
}