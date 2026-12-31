/**
 * Pan-India Major Railway Stations & Cities Directory
 * Covers all 18 Indian Railway Zones, major junctions, and legacy/common city aliases
 * for sub-millisecond local station search & corridor resolution.
 */

export const INDIAN_STATIONS = [
  // North India (Delhi, UP, Uttarakhand, Haryana, Punjab, Himachal, J&K, Rajasthan)
  { code: 'NDLS', name: 'New Delhi', city: 'New Delhi', state: 'Delhi', lat: 28.6429, lng: 77.2191 },
  { code: 'DLI', name: 'Old Delhi Jn', city: 'Delhi', state: 'Delhi', lat: 28.6619, lng: 77.2274 },
  { code: 'NZM', name: 'Hazrat Nizamuddin', city: 'New Delhi', state: 'Delhi', lat: 28.5877, lng: 77.2508 },
  { code: 'ANVT', name: 'Anand Vihar Terminal', city: 'New Delhi', state: 'Delhi', lat: 28.6469, lng: 77.316 },
  { code: 'CDG', name: 'Chandigarh Jn', city: 'Chandigarh', state: 'Chandigarh', lat: 30.7016, lng: 76.8213 },
  { code: 'UMB', name: 'Ambala Cantt Jn', city: 'Ambala', state: 'Haryana', lat: 30.3372, lng: 76.8286 },
  { code: 'ASR', name: 'Amritsar Jn', city: 'Amritsar', state: 'Punjab', lat: 31.633, lng: 74.8673 },
  { code: 'LDH', name: 'Ludhiana Jn', city: 'Ludhiana', state: 'Punjab', lat: 30.912, lng: 75.8473 },
  { code: 'JAT', name: 'Jammu Tawi', city: 'Jammu', state: 'Jammu & Kashmir', lat: 32.7068, lng: 74.8801 },
  { code: 'SVDK', name: 'SMVD Katra', city: 'Katra', state: 'Jammu & Kashmir', lat: 32.9896, lng: 74.9482 },
  { code: 'DDN', name: 'Dehradun', city: 'Dehradun', state: 'Uttarakhand', lat: 30.3137, lng: 78.0338 },
  { code: 'HW', name: 'Haridwar Jn', city: 'Haridwar', state: 'Uttarakhand', lat: 29.9487, lng: 78.1558 },
  { code: 'KGM', name: 'Kathgodam', city: 'Haldwani', state: 'Uttarakhand', lat: 29.2618, lng: 79.5469 },
  { code: 'LKO', name: 'Lucknow Charbagh NR', city: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8318, lng: 80.9195 },
  { code: 'CNB', name: 'Kanpur Central', city: 'Kanpur', state: 'Uttar Pradesh', lat: 26.4539, lng: 80.3511 },
  { code: 'PRYJ', name: 'Prayagraj Jn', city: 'Prayagraj', state: 'Uttar Pradesh', lat: 25.4448, lng: 81.8339 },
  { code: 'BSB', name: 'Varanasi Jn', city: 'Varanasi', state: 'Uttar Pradesh', lat: 25.3274, lng: 82.9866 },
  { code: 'DDU', name: 'Pt DD Upadhyaya Jn', city: 'Mughalsarai', state: 'Uttar Pradesh', lat: 25.2804, lng: 83.1204 },
  { code: 'GKP', name: 'Gorakhpur Jn', city: 'Gorakhpur', state: 'Uttar Pradesh', lat: 26.7595, lng: 83.3818 },
  { code: 'AGC', name: 'Agra Cantt', city: 'Agra', state: 'Uttar Pradesh', lat: 27.1578, lng: 77.9901 },
  { code: 'JHS', name: 'Virangana Lakshmibai Jhansi', city: 'Jhansi', state: 'Uttar Pradesh', lat: 25.4393, lng: 78.5546 },
  { code: 'JP', name: 'Jaipur Jn', city: 'Jaipur', state: 'Rajasthan', lat: 26.9196, lng: 75.788 },
  { code: 'JU', name: 'Jodhpur Jn', city: 'Jodhpur', state: 'Rajasthan', lat: 26.2838, lng: 73.0226 },
  { code: 'UDZ', name: 'Udaipur City', city: 'Udaipur', state: 'Rajasthan', lat: 24.5714, lng: 73.6991 },
  { code: 'AII', name: 'Ajmer Jn', city: 'Ajmer', state: 'Rajasthan', lat: 26.4557, lng: 74.6376 },
  { code: 'KOTA', name: 'Kota Jn', city: 'Kota', state: 'Rajasthan', lat: 25.2233, lng: 75.8812 },
  { code: 'BKN', name: 'Bikaner Jn', city: 'Bikaner', state: 'Rajasthan', lat: 28.0165, lng: 73.3119 },

  // West & Central India (Maharashtra, Gujarat, Goa, MP, Chhattisgarh)
  { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai', state: 'Maharashtra', lat: 18.9398, lng: 72.8355 },
  { code: 'LTT', name: 'Lokmanya Tilak Terminus', city: 'Mumbai', state: 'Maharashtra', lat: 19.0701, lng: 72.8919 },
  { code: 'BCT', name: 'Mumbai Central', city: 'Mumbai', state: 'Maharashtra', lat: 18.9696, lng: 72.8193 },
  { code: 'BDTS', name: 'Bandra Terminus', city: 'Mumbai', state: 'Maharashtra', lat: 19.0626, lng: 72.8407 },
  { code: 'KYN', name: 'Kalyan Jn', city: 'Kalyan', state: 'Maharashtra', lat: 19.2356, lng: 73.1305 },
  { code: 'PUNE', name: 'Pune Jn', city: 'Pune', state: 'Maharashtra', lat: 18.5289, lng: 73.8744 },
  { code: 'NGP', name: 'Nagpur Jn', city: 'Nagpur', state: 'Maharashtra', lat: 21.1524, lng: 79.0884 },
  { code: 'NK', name: 'Nashik Road', city: 'Nashik', state: 'Maharashtra', lat: 19.9482, lng: 73.8414 },
  { code: 'AWB', name: 'Aurangabad', city: 'Aurangabad', state: 'Maharashtra', lat: 19.8602, lng: 75.3113 },
  { code: 'KOP', name: 'CSMT Kolhapur', city: 'Kolhapur', state: 'Maharashtra', lat: 16.7028, lng: 74.2377 },
  { code: 'SUR', name: 'Solapur Jn', city: 'Solapur', state: 'Maharashtra', lat: 17.6669, lng: 75.8944 },
  { code: 'MAO', name: 'Madgaon Jn', city: 'Margao', state: 'Goa', lat: 15.2683, lng: 73.9698 },
  { code: 'THVM', name: 'Thivim', city: 'Mapusa', state: 'Goa', lat: 15.6197, lng: 73.835 },
  { code: 'ADI', name: 'Ahmedabad Jn', city: 'Ahmedabad', state: 'Gujarat', lat: 23.0265, lng: 72.6011 },
  { code: 'ST', name: 'Surat', city: 'Surat', state: 'Gujarat', lat: 21.2049, lng: 72.8408 },
  { code: 'BRC', name: 'Vadodara Jn', city: 'Vadodara', state: 'Gujarat', lat: 22.3108, lng: 73.1806 },
  { code: 'RJT', name: 'Rajkot Jn', city: 'Rajkot', state: 'Gujarat', lat: 22.3121, lng: 70.8022 },
  { code: 'VAPI', name: 'Vapi', city: 'Vapi', state: 'Gujarat', lat: 20.3718, lng: 72.9083 },
  { code: 'BPL', name: 'Bhopal Jn', city: 'Bhopal', state: 'Madhya Pradesh', lat: 23.2687, lng: 77.413 },
  { code: 'RKMP', name: 'Rani Kamalapati', city: 'Bhopal', state: 'Madhya Pradesh', lat: 23.2211, lng: 77.4393 },
  { code: 'INDB', name: 'Indore Jn', city: 'Indore', state: 'Madhya Pradesh', lat: 22.7176, lng: 75.8685 },
  { code: 'JBP', name: 'Jabalpur Jn', city: 'Jabalpur', state: 'Madhya Pradesh', lat: 23.1656, lng: 79.9511 },
  { code: 'ITJ', name: 'Itarsi Jn', city: 'Itarsi', state: 'Madhya Pradesh', lat: 22.6095, lng: 77.7647 },
  { code: 'GWL', name: 'Gwalior Jn', city: 'Gwalior', state: 'Madhya Pradesh', lat: 26.2151, lng: 78.182 },
  { code: 'R', name: 'Raipur Jn', city: 'Raipur', state: 'Chhattisgarh', lat: 21.2568, lng: 81.6296 },
  { code: 'BSP', name: 'Bilaspur Jn', city: 'Bilaspur', state: 'Chhattisgarh', lat: 22.0622, lng: 82.1645 },

  // East & Northeast India (West Bengal, Bihar, Jharkhand, Odisha, Assam, NE)
  { code: 'HWH', name: 'Howrah Jn', city: 'Kolkata', state: 'West Bengal', lat: 22.5839, lng: 88.3434 },
  { code: 'SDAH', name: 'Sealdah', city: 'Kolkata', state: 'West Bengal', lat: 22.5665, lng: 88.3702 },
  { code: 'KOAA', name: 'Kolkata Terminal', city: 'Kolkata', state: 'West Bengal', lat: 22.6012, lng: 88.3834 },
  { code: 'NJP', name: 'New Jalpaiguri Jn', city: 'Siliguri', state: 'West Bengal', lat: 26.6836, lng: 88.4437 },
  { code: 'DGR', name: 'Durgapur', city: 'Durgapur', state: 'West Bengal', lat: 23.4952, lng: 87.3193 },
  { code: 'ASN', name: 'Asansol Jn', city: 'Asansol', state: 'West Bengal', lat: 23.6915, lng: 86.9746 },
  { code: 'KGP', name: 'Kharagpur Jn', city: 'Kharagpur', state: 'West Bengal', lat: 22.339, lng: 87.325 },
  { code: 'PNBE', name: 'Patna Jn', city: 'Patna', state: 'Bihar', lat: 25.6033, lng: 85.1376 },
  { code: 'GAYA', name: 'Gaya Jn', city: 'Gaya', state: 'Bihar', lat: 24.8037, lng: 84.9994 },
  { code: 'MFP', name: 'Muzaffarpur Jn', city: 'Muzaffarpur', state: 'Bihar', lat: 26.1223, lng: 85.3779 },
  { code: 'BJU', name: 'Barauni Jn', city: 'Begusarai', state: 'Bihar', lat: 25.4718, lng: 85.9806 },
  { code: 'RNC', name: 'Ranchi Jn', city: 'Ranchi', state: 'Jharkhand', lat: 23.3504, lng: 85.3347 },
  { code: 'TATA', name: 'Tatanagar Jn', city: 'Jamshedpur', state: 'Jharkhand', lat: 22.7697, lng: 86.1973 },
  { code: 'DHN', name: 'Dhanbad Jn', city: 'Dhanbad', state: 'Jharkhand', lat: 23.7916, lng: 86.4281 },
  { code: 'BBS', name: 'Bhubaneswar', city: 'Bhubaneswar', state: 'Odisha', lat: 20.2665, lng: 85.8434 },
  { code: 'CTC', name: 'Cuttack Jn', city: 'Cuttack', state: 'Odisha', lat: 20.4638, lng: 85.8992 },
  { code: 'PURI', name: 'Puri', city: 'Puri', state: 'Odisha', lat: 19.8077, lng: 85.8371 },
  { code: 'ROU', name: 'Rourkela Jn', city: 'Rourkela', state: 'Odisha', lat: 22.2279, lng: 84.8634 },
  { code: 'GHY', name: 'Guwahati', city: 'Guwahati', state: 'Assam', lat: 26.1818, lng: 91.7513 },
  { code: 'KYQ', name: 'Kamakhya Jn', city: 'Guwahati', state: 'Assam', lat: 26.1542, lng: 91.6939 },
  { code: 'DBRG', name: 'Dibrugarh', city: 'Dibrugarh', state: 'Assam', lat: 27.4694, lng: 94.9457 },
  { code: 'DMV', name: 'Dimapur', city: 'Dimapur', state: 'Nagaland', lat: 25.9074, lng: 93.7336 },
  { code: 'AGTL', name: 'Agartala', city: 'Agartala', state: 'Tripura', lat: 23.7945, lng: 91.2818 },

  // South India (Tamil Nadu, Karnataka, Kerala, Telangana, Andhra Pradesh, Puducherry)
  { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2755 },
  { code: 'MS', name: 'Chennai Egmore', city: 'Chennai', state: 'Tamil Nadu', lat: 13.0776, lng: 80.2614 },
  { code: 'TBM', name: 'Tambaram', city: 'Chennai', state: 'Tamil Nadu', lat: 12.9259, lng: 80.118 },
  { code: 'TEN', name: 'Tirunelveli Jn', city: 'Tirunelveli', state: 'Tamil Nadu', lat: 8.7327, lng: 77.7089 },
  { code: 'CVP', name: 'Kovilpatti', city: 'Kovilpatti', state: 'Tamil Nadu', lat: 9.1714, lng: 77.8696 },
  { code: 'NCJ', name: 'Nagercoil Jn', city: 'Nagercoil', state: 'Tamil Nadu', lat: 8.165, lng: 77.4342 },
  { code: 'CAPE', name: 'Kanniyakumari', city: 'Kanyakumari', state: 'Tamil Nadu', lat: 8.0846, lng: 77.5471 },
  { code: 'TN', name: 'Tuticorin', city: 'Thoothukudi', state: 'Tamil Nadu', lat: 8.8037, lng: 78.1368 },
  { code: 'MDU', name: 'Madurai Jn', city: 'Madurai', state: 'Tamil Nadu', lat: 9.9195, lng: 78.1193 },
  { code: 'DG', name: 'Dindigul Jn', city: 'Dindigul', state: 'Tamil Nadu', lat: 10.3547, lng: 77.9844 },
  { code: 'TPJ', name: 'Tiruchchirappalli Jn', city: 'Tiruchirappalli', state: 'Tamil Nadu', lat: 10.7959, lng: 78.6856 },
  { code: 'TJ', name: 'Thanjavur Jn', city: 'Thanjavur', state: 'Tamil Nadu', lat: 10.7785, lng: 79.1381 },
  { code: 'VM', name: 'Villupuram Jn', city: 'Villupuram', state: 'Tamil Nadu', lat: 11.9367, lng: 79.4861 },
  { code: 'PDY', name: 'Puducherry', city: 'Puducherry', state: 'Puducherry', lat: 11.9261, lng: 79.8266 },
  { code: 'CBE', name: 'Coimbatore Jn', city: 'Coimbatore', state: 'Tamil Nadu', lat: 10.9968, lng: 76.9669 },
  { code: 'TUP', name: 'Tiruppur', city: 'Tiruppur', state: 'Tamil Nadu', lat: 11.1085, lng: 77.3411 },
  { code: 'ED', name: 'Erode Jn', city: 'Erode', state: 'Tamil Nadu', lat: 11.3284, lng: 77.727 },
  { code: 'SA', name: 'Salem Jn', city: 'Salem', state: 'Tamil Nadu', lat: 11.6695, lng: 78.1147 },
  { code: 'KPD', name: 'Katpadi Jn', city: 'Vellore', state: 'Tamil Nadu', lat: 12.9718, lng: 79.1384 },
  { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru', state: 'Karnataka', lat: 12.9781, lng: 77.5697 },
  { code: 'YPR', name: 'Yesvantpur Jn', city: 'Bengaluru', state: 'Karnataka', lat: 13.0235, lng: 77.5504 },
  { code: 'SMVB', name: 'SMVT Bengaluru', city: 'Bengaluru', state: 'Karnataka', lat: 13.0016, lng: 77.6484 },
  { code: 'KJM', name: 'Krishnarajapuram', city: 'Bengaluru', state: 'Karnataka', lat: 12.9999, lng: 77.6744 },
  { code: 'MYS', name: 'Mysuru Jn', city: 'Mysuru', state: 'Karnataka', lat: 12.3156, lng: 76.6455 },
  { code: 'MAQ', name: 'Mangaluru Central', city: 'Mangaluru', state: 'Karnataka', lat: 12.8624, lng: 74.843 },
  { code: 'MAJN', name: 'Mangaluru Jn', city: 'Mangaluru', state: 'Karnataka', lat: 12.8511, lng: 74.8781 },
  { code: 'UBL', name: 'SSS Hubballi Jn', city: 'Hubballi', state: 'Karnataka', lat: 15.3469, lng: 75.1496 },
  { code: 'BGM', name: 'Belagavi', city: 'Belagavi', state: 'Karnataka', lat: 15.8442, lng: 74.5094 },
  { code: 'TVC', name: 'Thiruvananthapuram Central', city: 'Thiruvananthapuram', state: 'Kerala', lat: 8.4875, lng: 76.9525 },
  { code: 'KCVL', name: 'Kochuveli', city: 'Thiruvananthapuram', state: 'Kerala', lat: 8.5245, lng: 76.9061 },
  { code: 'QLN', name: 'Kollam Jn', city: 'Kollam', state: 'Kerala', lat: 8.8856, lng: 76.5944 },
  { code: 'ERS', name: 'Ernakulam Jn', city: 'Kochi', state: 'Kerala', lat: 9.9699, lng: 76.2907 },
  { code: 'ERN', name: 'Ernakulam Town', city: 'Kochi', state: 'Kerala', lat: 9.9918, lng: 76.2877 },
  { code: 'AWY', name: 'Aluva', city: 'Kochi', state: 'Kerala', lat: 10.1076, lng: 76.357 },
  { code: 'TCR', name: 'Thrissur', city: 'Thrissur', state: 'Kerala', lat: 10.515, lng: 76.2081 },
  { code: 'PGT', name: 'Palakkad Jn', city: 'Palakkad', state: 'Kerala', lat: 10.8035, lng: 76.6391 },
  { code: 'CLT', name: 'Kozhikode Main', city: 'Kozhikode', state: 'Kerala', lat: 11.2478, lng: 75.7804 },
  { code: 'CAN', name: 'Kannur', city: 'Kannur', state: 'Kerala', lat: 11.8745, lng: 75.3694 },
  { code: 'SC', name: 'Secunderabad Jn', city: 'Hyderabad', state: 'Telangana', lat: 17.4344, lng: 78.5013 },
  { code: 'HYB', name: 'Hyderabad Deccan Nampally', city: 'Hyderabad', state: 'Telangana', lat: 17.3924, lng: 78.4671 },
  { code: 'KCG', name: 'Kacheguda', city: 'Hyderabad', state: 'Telangana', lat: 17.3879, lng: 78.4981 },
  { code: 'WL', name: 'Warangal', city: 'Warangal', state: 'Telangana', lat: 17.9784, lng: 79.6126 },
  { code: 'BZA', name: 'Vijayawada Jn', city: 'Vijayawada', state: 'Andhra Pradesh', lat: 16.5186, lng: 80.6199 },
  { code: 'VSKP', name: 'Visakhapatnam Jn', city: 'Visakhapatnam', state: 'Andhra Pradesh', lat: 17.7222, lng: 83.2896 },
  { code: 'TPTY', name: 'Tirupati', city: 'Tirupati', state: 'Andhra Pradesh', lat: 13.6285, lng: 79.4197 },
  { code: 'RU', name: 'Renigunta Jn', city: 'Tirupati', state: 'Andhra Pradesh', lat: 13.6438, lng: 79.5074 },
  { code: 'GNT', name: 'Guntur Jn', city: 'Guntur', state: 'Andhra Pradesh', lat: 16.3008, lng: 80.4428 },
  { code: 'NLR', name: 'Nellore', city: 'Nellore', state: 'Andhra Pradesh', lat: 14.453, lng: 79.9869 }
];

// Maps common/legacy city spellings to canonical city names in INDIAN_STATIONS
const CITY_ALIASES = {
  mangalore: ['mangaluru'],
  bangalore: ['bengaluru'],
  trivandrum: ['thiruvananthapuram'],
  cochin: ['kochi'],
  calicut: ['kozhikode'],
  trichur: ['thrissur'],
  quilon: ['kollam'],
  cannanore: ['kannur'],
  palghat: ['palakkad'],
  trichy: ['tiruchirappalli', 'tiruchchirappalli'],
  tuticorin: ['thoothukudi'],
  pondicherry: ['puducherry'],
  madras: ['chennai'],
  bombay: ['mumbai'],
  calcutta: ['kolkata'],
  benaras: ['varanasi'],
  banaras: ['varanasi'],
  allahabad: ['prayagraj'],
  baroda: ['vadodara'],
  vizag: ['visakhapatnam'],
  waltair: ['visakhapatnam'],
  mysore: ['mysuru'],
  hubli: ['hubballi'],
  belgaum: ['belagavi'],
  goa: ['margao', 'mapusa'],
  panjim: ['margao', 'mapusa'],
  nellai: ['tirunelveli'],
  kovai: ['coimbatore']
};

const STATION_BY_CODE = new Map(
  INDIAN_STATIONS.map((station) => [station.code.toUpperCase(), station])
);

const INDEXED_STATIONS = INDIAN_STATIONS.map((station) => {
  const codeLower = station.code.toLowerCase();
  const nameLower = station.name.toLowerCase();
  const cityLower = station.city.toLowerCase();
  const stateLower = station.state.toLowerCase();

  const matchingAliases = Object.entries(CITY_ALIASES)
    .filter(([, targets]) => targets.includes(cityLower))
    .map(([alias]) => alias);

  return {
    station,
    codeLower,
    nameLower,
    cityLower,
    stateLower,
    aliases: matchingAliases
  };
});

export function findStationByCode(code) {
  if (!code) return null;
  return STATION_BY_CODE.get(String(code).trim().toUpperCase()) || null;
}

export function searchStations(query, limit = 20) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return INDIAN_STATIONS.slice(0, limit);

  const scored = [];

  for (const item of INDEXED_STATIONS) {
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
      scored.push({ station: item.station, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.station);
}