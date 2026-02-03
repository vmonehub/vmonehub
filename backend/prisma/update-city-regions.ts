import { PrismaClient, RegionType } from '@prisma/client';

const prisma = new PrismaClient();

// Major Urban Cities (Metro + Tier-1)
const URBAN_CITIES = [
    // Metros
    'Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Chennai', 'Kolkata',
    // Tier-1
    'Pune', 'Ahmedabad', 'Surat', 'Jaipur', 'Lucknow', 'Kanpur',
    'Nagpur', 'Indore', 'Thane', 'Bhopal', 'Visakhapatnam', 'Patna',
    'Vadodara', 'Ghaziabad', 'Ludhiana', 'Agra', 'Nashik', 'Faridabad',
    'Meerut', 'Rajkot', 'Varanasi', 'Srinagar', 'Amritsar', 'Allahabad',
    'Ranchi', 'Howrah', 'Coimbatore', 'Jabalpur', 'Gwalior', 'Vijayawada',
    'Jodhpur', 'Madurai', 'Raipur', 'Kota', 'Chandigarh', 'Guwahati',
    'Solapur', 'Hubli', 'Mysore', 'Tiruchirappalli', 'Bareilly', 'Aligarh',
    'Moradabad', 'Jalandhar', 'Bhubaneswar', 'Salem', 'Warangal', 'Guntur',
    'Bhiwandi', 'Saharanpur', 'Gorakhpur', 'Bikaner', 'Amravati', 'Noida',
    'Jamshedpur', 'Bhilai', 'Cuttack', 'Firozabad', 'Kochi', 'Nellore',
    'Bhavnagar', 'Dehradun', 'Durgapur', 'Asansol', 'Nanded', 'Kolhapur',
    'Ajmer', 'Gulbarga', 'Jamnagar', 'Ujjain', 'Loni', 'Siliguri',
    'Jhansi', 'Ulhasnagar', 'Jammu', 'Mangalore', 'Erode', 'Belgaum',
    'Ambattur', 'Tirunelveli', 'Malegaon', 'Gaya', 'Jalgaon', 'Udaipur',
    'Maheshtala'
];

// Semi-Urban Cities (Tier-2 & Tier-3, District HQs)
const SEMI_URBAN_CITIES = [
    // State Capitals not in Urban
    'Thiruvananthapuram', 'Shimla', 'Gangtok', 'Itanagar', 'Dispur',
    'Imphal', 'Aizawl', 'Kohima', 'Agartala', 'Shillong', 'Port Blair',
    'Silvassa', 'Daman', 'Kavaratti', 'Puducherry',
    // Major Tier-2/3 Cities
    'Davangere', 'Bellary', 'Bijapur', 'Shimoga', 'Tumkur', 'Raichur',
    'Bidar', 'Hospet', 'Gadag', 'Robertsonpet', 'Hassan', 'Bhadravati',
    'Chitradurga', 'Udupi', 'Kolar', 'Mandya', 'Chikmagalur', 'Gangavati',
    'Bagalkot', 'Ranibennur', 'Karwar', 'Sirsi', 'Puttur', 'Bhatkal',
    // Tamil Nadu
    'Vellore', 'Thanjavur', 'Dindigul', 'Cuddalore', 'Kanchipuram',
    'Karur', 'Rajapalayam', 'Nagercoil', 'Kumbakonam', 'Tiruvannamalai',
    'Pollachi', 'Pudukkottai', 'Neyveli', 'Nagapattinam', 'Viluppuram',
    // Kerala
    'Kozhikode', 'Kollam', 'Thrissur', 'Palakkad', 'Alappuzha',
    'Malappuram', 'Kannur', 'Kasaragod', 'Kottayam', 'Thalassery',
    // Andhra Pradesh & Telangana
    'Tirupati', 'Kakinada', 'Rajahmundry', 'Kadapa', 'Anantapur',
    'Kurnool', 'Eluru', 'Ongole', 'Nizamabad', 'Karimnagar',
    'Khammam', 'Mahbubnagar', 'Adilabad', 'Suryapet', 'Miryalaguda',
    // Maharashtra
    'Aurangabad', 'Akola', 'Latur', 'Dhule', 'Ahmednagar',
    'Ichalkaranji', 'Parbhani', 'Panvel', 'Yavatmal', 'Achalpur',
    'Osmanabad', 'Nandurbar', 'Wardha', 'Udgir', 'Hinganghat',
    // Gujarat
    'Anand', 'Nadiad', 'Morbi', 'Surendranagar', 'Gandhidham',
    'Navsari', 'Veraval', 'Porbandar', 'Godhra', 'Bhuj',
    'Vapi', 'Bharuch', 'Junagadh', 'Gandhingar', 'Mehsana',
    // Rajasthan
    'Alwar', 'Bharatpur', 'Sikar', 'Pali', 'Tonk',
    'Kishangarh', 'Beawar', 'Hanumangarh', 'Sri Ganganagar', 'Churu',
    // Uttar Pradesh
    'Mathura', 'Rampur', 'Shahjahanpur', 'Farrukhabad', 'Muzaffarnagar',
    'Hapur', 'Etawah', 'Mirzapur', 'Bulandshahr', 'Sambhal',
    'Amroha', 'Hardoi', 'Fatehpur', 'Raebareli', 'Orai',
    // Madhya Pradesh
    'Gwalior', 'Ujjain', 'Sagar', 'Dewas', 'Satna',
    'Ratlam', 'Rewa', 'Murwara', 'Singrauli', 'Burhanpur',
    'Khandwa', 'Morena', 'Bhind', 'Chhindwara', 'Guna',
    // Punjab & Haryana
    'Patiala', 'Bathinda', 'Hoshiarpur', 'Mohali', 'Batala',
    'Pathankot', 'Moga', 'Abohar', 'Malerkotla', 'Khanna',
    'Phagwara', 'Muktsar', 'Barnala', 'Rajpura', 'Firozpur',
    'Kapurthala', 'Zirakpur', 'Kot Kapura', 'Faridkot', 'Sunam',
    'Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Yamunanagar',
    'Rohtak', 'Hisar', 'Karnal', 'Sonipat', 'Panchkula',
    // Bihar & Jharkhand
    'Bhagalpur', 'Muzaffarpur', 'Darbhanga', 'Purnia', 'Bihar Sharif',
    'Arrah', 'Begusarai', 'Katihar', 'Munger', 'Chhapra',
    'Dhanbad', 'Bokaro', 'Deoghar', 'Phusro', 'Hazaribagh',
    'Giridih', 'Ramgarh', 'Medininagar', 'Chirkunda',
    // West Bengal
    'Siliguri', 'Durgapur', 'Bardhaman', 'Malda', 'Baharampur',
    'Habra', 'Kharagpur', 'Shantipur', 'Dankuni', 'Dhulian',
    'Ranaghat', 'Haldia', 'Raiganj', 'Krishnanagar', 'Nabadwip',
    // Odisha
    'Rourkela', 'Brahmapur', 'Sambalpur', 'Puri', 'Balasore',
    'Bhadrak', 'Baripada', 'Jharsuguda', 'Jeypore', 'Barbil',
    // Chhattisgarh
    'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon', 'Jagdalpur',
    'Raigarh', 'Ambikapur', 'Mahasamund', 'Dhamtari', 'Chirmiri',
    // Uttarakhand
    'Haridwar', 'Roorkee', 'Haldwani', 'Rudrapur', 'Kashipur',
    'Rishikesh', 'Pithoragarh', 'Jaspur', 'Almora',
    // Himachal Pradesh
    'Solan', 'Mandi', 'Palampur', 'Baddi', 'Nahan',
    'Sundernagar', 'Chamba',
    // Jammu & Kashmir
    'Anantnag', 'Baramulla', 'Sopore', 'Kathua', 'Udhampur',
    // North East
    'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia', 'Silchar',
    'Tezpur', 'Dimapur', 'Mokokchung', 'Tuensang', 'Zunheboto'
];

async function updateCityRegions() {
    console.log('🚀 Starting city region classification...\n');

    try {
        // Update Urban cities
        console.log('📍 Updating URBAN cities...');
        const urbanResult = await prisma.city.updateMany({
            where: {
                name: {
                    in: URBAN_CITIES
                }
            },
            data: {
                regionType: RegionType.URBAN
            }
        });
        console.log(`✅ Updated ${urbanResult.count} cities to URBAN\n`);

        // Update Semi-Urban cities
        console.log('📍 Updating SEMI_URBAN cities...');
        const semiUrbanResult = await prisma.city.updateMany({
            where: {
                name: {
                    in: SEMI_URBAN_CITIES
                }
            },
            data: {
                regionType: RegionType.SEMI_URBAN
            }
        });
        console.log(`✅ Updated ${semiUrbanResult.count} cities to SEMI_URBAN\n`);

        // Count remaining Rural cities (default)
        const ruralCount = await prisma.city.count({
            where: {
                regionType: RegionType.RURAL
            }
        });
        console.log(`📍 Remaining RURAL cities: ${ruralCount}\n`);

        // Show summary
        const totalUrban = await prisma.city.count({ where: { regionType: RegionType.URBAN } });
        const totalSemiUrban = await prisma.city.count({ where: { regionType: RegionType.SEMI_URBAN } });
        const totalRural = await prisma.city.count({ where: { regionType: RegionType.RURAL } });

        console.log('📊 Final Summary:');
        console.log(`   URBAN: ${totalUrban} cities`);
        console.log(`   SEMI_URBAN: ${totalSemiUrban} cities`);
        console.log(`   RURAL: ${totalRural} cities`);
        console.log(`   TOTAL: ${totalUrban + totalSemiUrban + totalRural} cities\n`);

        console.log('✅ City region classification completed successfully!');
    } catch (error) {
        console.error('❌ Error updating city regions:', error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

updateCityRegions();
