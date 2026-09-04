export interface IndianState {
  name: string;
  code: string;
  gstCode: string;
  cities: string[];
}

export const INDIAN_STATES: IndianState[] = [
  {
    name: 'Andhra Pradesh',
    code: 'AP',
    gstCode: '37',
    cities: [
      'Visakhapatnam',
      'Vijayawada',
      'Guntur',
      'Nellore',
      'Kurnool',
      'Rajahmundry',
      'Tirupati',
      'Kadapa',
    ],
  },
  {
    name: 'Arunachal Pradesh',
    code: 'AR',
    gstCode: '12',
    cities: ['Itanagar', 'Naharlagun', 'Pasighat', 'Tawang', 'Ziro'],
  },
  {
    name: 'Assam',
    code: 'AS',
    gstCode: '18',
    cities: [
      'Guwahati',
      'Silchar',
      'Dibrugarh',
      'Jorhat',
      'Nagaon',
      'Tinsukia',
      'Tezpur',
    ],
  },
  {
    name: 'Bihar',
    code: 'BR',
    gstCode: '10',
    cities: [
      'Patna',
      'Gaya',
      'Bhagalpur',
      'Muzaffarpur',
      'Purnia',
      'Darbhanga',
      'Bihar Sharif',
      'Arrah',
    ],
  },
  {
    name: 'Chhattisgarh',
    code: 'CG',
    gstCode: '22',
    cities: ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon'],
  },
  {
    name: 'Goa',
    code: 'GA',
    gstCode: '30',
    cities: ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda'],
  },
  {
    name: 'Gujarat',
    code: 'GJ',
    gstCode: '24',
    cities: [
      'Ahmedabad',
      'Surat',
      'Vadodara',
      'Rajkot',
      'Bhavnagar',
      'Jamnagar',
      'Gandhinagar',
      'Junagadh',
      'Anand',
    ],
  },
  {
    name: 'Haryana',
    code: 'HR',
    gstCode: '06',
    cities: [
      'Faridabad',
      'Gurgaon',
      'Panipat',
      'Ambala',
      'Yamunanagar',
      'Rohtak',
      'Hisar',
      'Karnal',
      'Sonipat',
    ],
  },
  {
    name: 'Himachal Pradesh',
    code: 'HP',
    gstCode: '02',
    cities: [
      'Shimla',
      'Dharamshala',
      'Solan',
      'Mandi',
      'Kullu',
      'Manali',
      'Palampur',
    ],
  },
  {
    name: 'Jharkhand',
    code: 'JH',
    gstCode: '20',
    cities: [
      'Ranchi',
      'Jamshedpur',
      'Dhanbad',
      'Bokaro',
      'Deoghar',
      'Hazaribagh',
      'Giridih',
    ],
  },
  {
    name: 'Karnataka',
    code: 'KA',
    gstCode: '29',
    cities: [
      'Bangalore',
      'Mysore',
      'Hubli',
      'Mangalore',
      'Belgaum',
      'Gulbarga',
      'Davangere',
      'Bellary',
      'Tumkur',
    ],
  },
  {
    name: 'Kerala',
    code: 'KL',
    gstCode: '32',
    cities: [
      'Thiruvananthapuram',
      'Kochi',
      'Kozhikode',
      'Thrissur',
      'Kollam',
      'Palakkad',
      'Alappuzha',
      'Kannur',
    ],
  },
  {
    name: 'Madhya Pradesh',
    code: 'MP',
    gstCode: '23',
    cities: [
      'Indore',
      'Bhopal',
      'Jabalpur',
      'Gwalior',
      'Ujjain',
      'Sagar',
      'Dewas',
      'Satna',
      'Ratlam',
    ],
  },
  {
    name: 'Maharashtra',
    code: 'MH',
    gstCode: '27',
    cities: [
      'Mumbai',
      'Pune',
      'Nagpur',
      'Thane',
      'Nashik',
      'Aurangabad',
      'Solapur',
      'Kolhapur',
      'Amravati',
      'Navi Mumbai',
    ],
  },
  {
    name: 'Manipur',
    code: 'MN',
    gstCode: '14',
    cities: ['Imphal', 'Thoubal', 'Bishnupur', 'Churachandpur'],
  },
  {
    name: 'Meghalaya',
    code: 'ML',
    gstCode: '17',
    cities: ['Shillong', 'Tura', 'Nongstoin', 'Jowai'],
  },
  {
    name: 'Mizoram',
    code: 'MZ',
    gstCode: '15',
    cities: ['Aizawl', 'Lunglei', 'Champhai', 'Serchhip'],
  },
  {
    name: 'Nagaland',
    code: 'NL',
    gstCode: '13',
    cities: ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang'],
  },
  {
    name: 'Odisha',
    code: 'OR',
    gstCode: '21',
    cities: [
      'Bhubaneswar',
      'Cuttack',
      'Rourkela',
      'Berhampur',
      'Sambalpur',
      'Puri',
      'Balasore',
    ],
  },
  {
    name: 'Punjab',
    code: 'PB',
    gstCode: '03',
    cities: [
      'Ludhiana',
      'Amritsar',
      'Jalandhar',
      'Patiala',
      'Bathinda',
      'Mohali',
      'Pathankot',
      'Hoshiarpur',
    ],
  },
  {
    name: 'Rajasthan',
    code: 'RJ',
    gstCode: '08',
    cities: [
      'Jaipur',
      'Jodhpur',
      'Kota',
      'Bikaner',
      'Udaipur',
      'Ajmer',
      'Bhilwara',
      'Alwar',
      'Sikar',
    ],
  },
  {
    name: 'Sikkim',
    code: 'SK',
    gstCode: '11',
    cities: ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan'],
  },
  {
    name: 'Tamil Nadu',
    code: 'TN',
    gstCode: '33',
    cities: [
      'Chennai',
      'Coimbatore',
      'Madurai',
      'Tiruchirappalli',
      'Salem',
      'Tirunelveli',
      'Erode',
      'Vellore',
      'Thoothukudi',
    ],
  },
  {
    name: 'Telangana',
    code: 'TG',
    gstCode: '36',
    cities: [
      'Hyderabad',
      'Warangal',
      'Nizamabad',
      'Khammam',
      'Karimnagar',
      'Ramagundam',
      'Mahbubnagar',
    ],
  },
  {
    name: 'Tripura',
    code: 'TR',
    gstCode: '16',
    cities: ['Agartala', 'Udaipur', 'Dharmanagar', 'Kailashahar'],
  },
  {
    name: 'Uttar Pradesh',
    code: 'UP',
    gstCode: '09',
    cities: [
      'Lucknow',
      'Kanpur',
      'Ghaziabad',
      'Agra',
      'Varanasi',
      'Meerut',
      'Allahabad',
      'Bareilly',
      'Aligarh',
      'Noida',
    ],
  },
  {
    name: 'Uttarakhand',
    code: 'UK',
    gstCode: '05',
    cities: [
      'Dehradun',
      'Haridwar',
      'Roorkee',
      'Haldwani',
      'Rudrapur',
      'Kashipur',
      'Rishikesh',
    ],
  },
  {
    name: 'West Bengal',
    code: 'WB',
    gstCode: '19',
    cities: [
      'Kolkata',
      'Howrah',
      'Durgapur',
      'Asansol',
      'Siliguri',
      'Bardhaman',
      'Malda',
      'Kharagpur',
    ],
  },
  // Union Territories
  {
    name: 'Andaman and Nicobar Islands',
    code: 'AN',
    gstCode: '35',
    cities: ['Port Blair', 'Car Nicobar', 'Diglipur'],
  },
  {
    name: 'Chandigarh',
    code: 'CH',
    gstCode: '04',
    cities: ['Chandigarh'],
  },
  {
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    code: 'DH',
    gstCode: '26',
    cities: ['Daman', 'Diu', 'Silvassa'],
  },
  {
    name: 'Delhi',
    code: 'DL',
    gstCode: '07',
    cities: [
      'New Delhi',
      'North Delhi',
      'South Delhi',
      'East Delhi',
      'West Delhi',
      'Central Delhi',
      'Dwarka',
      'Rohini',
    ],
  },
  {
    name: 'Jammu and Kashmir',
    code: 'JK',
    gstCode: '01',
    cities: ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur'],
  },
  {
    name: 'Ladakh',
    code: 'LA',
    gstCode: '38',
    cities: ['Leh', 'Kargil'],
  },
  {
    name: 'Lakshadweep',
    code: 'LD',
    gstCode: '31',
    cities: ['Kavaratti', 'Agatti', 'Amini'],
  },
  {
    name: 'Puducherry',
    code: 'PY',
    gstCode: '34',
    cities: ['Puducherry', 'Karaikal', 'Mahe', 'Yanam'],
  },
];

/**
 * Validate if GSTIN matches the selected state code
 * GSTIN format: First 2 digits represent state code
 */
export function validateGSTStateCode(
  gstin: string | null | undefined,
  stateCode: string,
): { valid: boolean; message?: string } {
  // If no GSTIN provided, skip validation
  if (!gstin || gstin.trim() === '') {
    return { valid: true };
  }

  // GSTIN should be 15 characters
  if (gstin.length !== 15) {
    return { valid: false, message: 'GSTIN must be 15 characters long' };
  }

  // Extract first 2 digits from GSTIN
  const gstinStateCode = gstin.substring(0, 2);

  // Check if it matches the selected state's GST code
  if (gstinStateCode !== stateCode) {
    const state = INDIAN_STATES.find((s) => s.gstCode === stateCode);
    return {
      valid: false,
      message: `GSTIN state code (${gstinStateCode}) doesn't match selected state ${state?.name} (${stateCode})`,
    };
  }

  return { valid: true };
}

/**
 * Get state by GST code
 */
export function getStateByGSTCode(gstCode: string): IndianState | undefined {
  return INDIAN_STATES.find((state) => state.gstCode === gstCode);
}

/**
 * Get cities for a state by GST code
 */
export function getCitiesByStateCode(gstCode: string): string[] {
  const state = getStateByGSTCode(gstCode);
  return state ? state.cities : [];
}

/**
 * Get all states
 */
export function getAllStates(): IndianState[] {
  return INDIAN_STATES;
}
