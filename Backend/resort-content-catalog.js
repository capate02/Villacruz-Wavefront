// Initial public content currently shown by the two customer resort sites.
// It is inserted once into resort_public_content so staff edits become the source of truth.
const content = [
  ...[
    ["Beach Area", "Beachfront", "Relax beside the shore and enjoy the beachfront setting.", "White sand beach", "✓ White sand beach · Sunbeds · Umbrellas · Safe swimming"],
    ["Rooms & Villas", "Rooms", "Comfortable rooms and villas with ocean views.", "Modern sea villa", "✓ Air-conditioned · Private balcony · Free Wi-Fi · Family friendly"],
    ["Function Hall", "Indoor", "A spacious venue for weddings, meetings, and celebrations.", "Function hall", "✓ Up to 200 guests · Air-conditioned · Sound system · Custom setup"],
    ["Activities", "Recreation", "Try exciting activities for families and groups.", "Water activities", "✓ Banana boat · Jetski · Island hopping · Kayaking"],
    ["Food & Dining", "Other Services", "Enjoy local and international dishes with a beach view.", "Seaside dining", "✓ Restaurant and bar · Fresh seafood · Group meals"],
    ["Resort Facilities", "Outdoor", "Shared facilities are available around the resort grounds.", "Tropical grounds", "✓ Landscaped grounds · Showers · Parking · Security"],
    ["Special Features", "Recreation", "Enjoy memorable experiences around the resort.", "Sunset bonfire", "✓ Bonfire area · Sunset viewing · Photo spots"]
  ].map(([name, category, description, label, features]) => ({ resort: "wavefront", type: "amenity", name, category, description, image: "assets/gallery/43.jpg", status: "available", details: { label, features, tag: category, position: "center center" } })),
  ...[
    ["Swimming Pool", "Aquatic", "A resort pool for day visits and group gatherings.", 50, ["assets/gallery/49.jpg", "assets/gallery/56.jpg", "assets/gallery/fool.jpg"]],
    ["Rooms, Villas & Cottages", "Indoor", "Bookable room and cottage options with rates shown on the reservation page.", 42, ["assets/gallery/43.jpg", "assets/gallery/44.jpg", "assets/gallery/45.jpg", "assets/gallery/rates.jpg"]],
    ["Pavilions", "Outdoor", "Covered seating areas for families and groups.", 52, ["assets/gallery/53.jpg", "assets/gallery/54.jpg", "assets/gallery/55.jpg"]],
    ["Function Hall", "Indoor", "Indoor space used for meetings and group events.", 57, ["assets/gallery/48.jpg", "assets/gallery/58.jpg", "assets/gallery/59.jpg", "assets/gallery/60.jpg"]],
    ["Resort Grounds", "Outdoor", "Palm trees, gardens, and landscaped grounds.", 47, ["assets/gallery/46.jpg"]],
    ["Dining & Gathering Areas", "Other Services", "Covered spaces where guests can sit and gather.", 51, ["assets/gallery/36.jpg"]]
  ].map(([name, category, description, image, galleryImages]) => ({ resort: "villa_cruz", type: "amenity", name, category, description, image: `assets/gallery/${image}.jpg`, status: "available", details: { label: name, features: "Contact the resort for current availability and details.", galleryImages } })),
  ...[
    ["Beach Wedding Package", "Wedding", "Celebrate with an ocean view and a beautiful beachfront setup.", "✓ Ceremony setup · Reception area · Catering options · Photo spots"],
    ["Island Night Party", "Special Event", "Enjoy live music, a beach bonfire, food, and drinks under the stars.", "✓ Live band · Bonfire setup · Food and drinks · Open to guests"],
    ["Company Team Building", "Corporate", "Bring your team together with beach games and activities.", "✓ Team games · Function hall · Meals · Custom packages"],
    ["Valentine Sunset Dinner", "Special Event", "Share a romantic beachfront dinner with live acoustic music.", "✓ Candlelight setup · Special menu · Live music · Couple photo area"],
    ["Seafood Festival", "Food & Dining", "Taste fresh seafood and local favorites beside the water.", "✓ Buffet setup · Live cooking · Local cuisine · Open to guests"],
    ["Summer Beach Party", "Family Event", "Dance, play, and enjoy a summer beach celebration.", "✓ Guest DJ · Beach games · Food and drinks · All ages"],
    ["Bikolano Cultural Night", "Cultural", "Experience local traditions with live performances by the shore.", "✓ Cultural show · Local food stalls · Live music · Open to guests"],
    ["Birthday Celebration", "Private Party", "Celebrate with a personalized beachside gathering.", "✓ Venue setup · Food packages · Photo booth · Custom themes"]
  ].map(([name, category, description, features]) => ({ resort: "wavefront", type: "event", name, category, description, image: "assets/gallery/48.jpg", status: "planned", details: { tag: category, label: name, features, eventType: category === "Wedding" || category === "Corporate" || category === "Private Party" ? "Party" : category === "Food & Dining" ? "Activity" : "Party", recurrence: "One-time" } })),
  ...[
    ["Beach Wedding Package", "Wedding", "Ask the Villa Cruz team about a beach wedding setup and available packages.", 47, ["assets/gallery/46.jpg", "assets/gallery/50.jpg", "assets/gallery/51.jpg"]],
    ["Bikolano Cultural Night", "Cultural", "Ask about cultural gatherings, local food, and event space at Villa Cruz.", 52, ["assets/gallery/53.jpg", "assets/gallery/54.jpg", "assets/gallery/55.jpg"]],
    ["Birthday Celebration", "Private Party", "Plan a birthday gathering with family and friends at Villa Cruz.", 55, ["assets/gallery/52.jpg", "assets/gallery/53.jpg", "assets/gallery/54.jpg"]],
    ["Company Team Building", "Corporate", "Ask the resort about group activities, pavilion space, and meeting arrangements.", 59, ["assets/gallery/57.jpg", "assets/gallery/58.jpg", "assets/gallery/60.jpg"]],
    ["Island Night Party", "Special Event", "Ask about evening gatherings and poolside event arrangements.", 49, ["assets/gallery/fool.jpg", "assets/gallery/47.jpg", "assets/gallery/50.jpg"]]
  ].map(([name, category, description, image, galleryImages]) => ({ resort: "villa_cruz", type: "event", name, category, description, image: `assets/gallery/${image}.jpg`, status: "planned", details: { tag: category, label: name, galleryImages } })),
  { resort: "villa_cruz", type: "event", name: "Provincial Convergence Forum cum IA Congress 2026", category: "Conference", description: "The Provincial Convergence Forum and IA Congress at Villa Cruz Nature’s Resort.", image: "assets/gallery/48.jpg", status: "upcoming", startDate: "2026-10-21", endDate: "2026-10-22", startTime: "08:00", endTime: "17:00", details: { tag: "Conference", label: "Provincial Convergence Forum", features: "Villa Cruz Nature’s Resort", galleryImages: ["assets/gallery/57.jpg", "assets/gallery/58.jpg", "assets/gallery/59.jpg", "assets/gallery/60.jpg"] } }
];

module.exports = content;
