const categories = {
    cottages: "Cottages & Rooms",
    pool: "Swimming Pool",
    grounds: "Resort Grounds",
    moments: "Guest Moments",
    hall: "Function Hall & Events",
    dining: "Dining & Pavilion",
    offers: "Offers & Rates"
};

const galleryGroups = [
    ["cottages", [1, 2, 3, 4, 11, 33, 37, 38, 39, 42]],
    ["hall", [5, 6, 7, 8, 9, 10, 32, 35, 48, 57, 58, 59, 60]],
    ["pool", [12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 26, 27, 28, 29, 30, 34, 47, 49, 50, 56]],
    ["moments", [21, 31, 52, 53, 54, 55]],
    ["dining", [36, 51]],
    ["grounds", [40, 41, 43, 44, 45, 46]]
];
const galleryCategoryById = new Map(galleryGroups.flatMap(([category, ids]) => ids.map(id => [id, category])));
const galleryCaptions = {
    32: "Pool party announcement",
    35: "Villa Cruz event promotion",
    36: "Resort fountain and dining area",
    42: "Garden cottage exterior",
    43: "Resort building and garden walkway",
    44: "Main resort building and entrance drive",
    45: "Resort building exterior",
    46: "Resort courtyard and parking area",
    47: "Palm lined pool deck and pavilions",
    48: "Provincial Convergence Forum banner",
    49: "Pool at night",
    50: "Daytime pool and resort building",
    51: "Covered dining walkway",
    52: "Guests at a resort pavilion",
    53: "Guests at the covered pavilion",
    54: "Pavilion gathering",
    55: "Cottage pavilion gathering",
    56: "Covered pool and walkway",
    57: "Function hall conference session",
    58: "Function hall presentation",
    59: "Conference room and attendees",
    60: "Wide view of conference room"
};

const gallery = Array.from({ length: 60 }, (_, index) => {
    const id = index + 1;
    const category = galleryCategoryById.get(id) || "grounds";
    const title = galleryCaptions[id] || `${categories[category]} · photo ${String(id).padStart(2, "0")}`;
    return { id: String(id), src: `assets/gallery/${id}.jpg`, title, category: categories[category] };
});
gallery.push(
    { id: "rates", src: "assets/gallery/rates.jpg", title: "Villa Cruz rates", category: categories.offers },
    { id: "pool-night", src: "assets/gallery/fool.jpg", title: "Illuminated pool at night", category: categories.pool }
);

const events = [
    {
        title: "Provincial Convergence Forum cum IA Congress 2026",
        category: "Conference",
        startDate: "2026-10-21",
        endDate: "2026-10-22",
        description: "A conference event shown on the Villa Cruz event banner.",
        image: "assets/gallery/48.jpg"
    }
];

const sections = {
    overview: {
        title: "About Villa Cruz Nature’s Resort",
        description: "Villa Cruz Nature’s Resort is in Brgy. Balud, San Roque, Northern Samar. The resort includes swimming pools, cottages, pavilions, landscaped grounds, and event spaces.",
        resort: {
            name: "Villa Cruz Nature’s Resort",
            address: "Brgy. Balud, San Roque, Northern Samar 6415, Philippines",
            businessHours: "Contact the resort for current hours",
            phone: "+63 969 4899 978 / +63 950 3647 108",
            phoneHref: "tel:+639694899978"
        },
        policies: [
            "Entrance is ₱250 per guest on regular days.",
            "Please contact the resort to confirm check-in, outside food, and pet guidelines."
        ],
        faqs: [
            { question: "How much is the entrance fee?", answer: "The posted rate is ₱250 per guest. Please contact the resort to confirm current fees." },
            { question: "How can I reserve a room or cottage?", answer: "Choose a date and available option on the reservation page. Reservations are subject to availability and payment verification." },
            { question: "What are the check-in and check-out times?", answer: "Please contact Villa Cruz to confirm current check-in and check-out times." },
            { question: "Can I ask about outside food, pets, or parking?", answer: "Please contact the resort team to confirm current guidelines and parking arrangements." }
        ]
    },
    amenities: {
        title: "Amenities",
        items: [
            { name: "Swimming Pool", description: "A resort pool for day visits and group gatherings.", image: "assets/gallery/50.jpg" },
            { name: "Rooms, Villas & Cottages", description: "Bookable room and cottage options with rates shown on the reservation page.", image: "assets/gallery/42.jpg" },
            { name: "Pavilions", description: "Covered seating areas for families and groups.", image: "assets/gallery/52.jpg" },
            { name: "Function Hall", description: "Indoor space used for meetings and group events.", image: "assets/gallery/57.jpg" },
            { name: "Resort Grounds", description: "Palm trees, gardens, and landscaped outdoor areas.", image: "assets/gallery/47.jpg" },
            { name: "Dining & Gathering Areas", description: "Covered spaces where guests can sit and gather.", image: "assets/gallery/51.jpg" }
        ]
    },
    activities: {
        title: "Activities",
        items: [
            { name: "Swimming", description: "Enjoy a visit to the resort pool. Contact Villa Cruz for current pool access and safety guidance.", image: "assets/gallery/49.jpg", galleryImages: ["assets/gallery/50.jpg", "assets/gallery/56.jpg", "assets/gallery/fool.jpg"] },
            { name: "Family & Group Gatherings", description: "Reserve a pavilion or cottage for time with family and friends.", image: "assets/gallery/53.jpg", galleryImages: ["assets/gallery/52.jpg", "assets/gallery/54.jpg", "assets/gallery/55.jpg"] },
            { name: "Meetings & Celebrations", description: "Ask the resort team about availability for a meeting or private event.", image: "assets/gallery/58.jpg", galleryImages: ["assets/gallery/48.jpg", "assets/gallery/57.jpg", "assets/gallery/59.jpg", "assets/gallery/60.jpg"] },
            { name: "Relax in the Gardens", description: "Spend time among the resort’s palms and landscaped grounds.", image: "assets/gallery/46.jpg", galleryImages: ["assets/gallery/47.jpg", "assets/gallery/43.jpg", "assets/gallery/44.jpg"] }
        ]
    },
    location: {
        title: "Find Villa Cruz Nature’s Resort",
        address: "Brgy. Balud, San Roque, Northern Samar 6415, Philippines",
        mapUrl: "https://maps.google.com/?q=Villa+Cruz+Nature%27s+Resort,+San+Roque,+Northern+Samar",
        directions: "Open directions in Google Maps",
        phone: "+63 969 4899 978 / +63 950 3647 108",
        phoneHref: "tel:+639694899978",
        businessHours: "Contact the resort for current hours"
    }
};

function getVillaCruzSection(section) {
    if (section === "gallery") return { section, categories: Object.values(categories), photos: gallery };
    if (section === "events") {
        const today = new Date().toISOString().slice(0, 10);
        return { section, title: "Resort Events", items: events.filter(event => event.endDate >= today) };
    }
    return sections[section] ? { section, ...sections[section] } : null;
}

module.exports = { getVillaCruzSection };
