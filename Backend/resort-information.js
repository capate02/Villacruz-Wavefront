const informationSections = {
    overview: {
        title: "About Wavefront Beach Resort",
        description: "Wavefront Beach Resort is on San Roque–Cababtuan Old Road in San Roque, Northern Samar. The resort is open daily, with Beach Party Night every Saturday.",
        highlights: ["Beachfront setting", "Family friendly", "Rooms and cottages", "Events by the sea"],
        details: [
            { label: "Resort", value: "Wavefront Beach Resort" },
            { label: "Facebook rating", value: "Not yet rated (0 reviews)" },
            { label: "Address", value: "San Roque–Cababtuan Old Road, San Roque, Northern Samar 6415, Philippines" },
            { label: "Business hours", value: "Open daily" },
            { label: "Saturday event", value: "Beach Party Night" },
            { label: "Phone", value: "0975 631 9258", href: "tel:+639756319258" },
            { label: "Email", value: "wavefront.beachresort888@gmail.com", href: "mailto:wavefront.beachresort888@gmail.com" },
            { label: "Facebook", value: "Wavefront Beach Resort" }
        ],
        policies: [
            "A valid ID is required at check-in.",
            "Check-in is at 2:00 PM; check-out is at 12:00 PM.",
            "Please follow resort guidelines and keep shared areas clean.",
            "Ask the resort team about outside food and pet policies."
        ],
        faqs: [
            { question: "What are check-in and check-out times?", answer: "Check-in is at 2:00 PM and check-out is at 12:00 PM." },
            { question: "Do you allow walk-in guests?", answer: "Contact the resort to confirm current availability." },
            { question: "Is outside food allowed?", answer: "Please ask the resort team about current dining guidelines." },
            { question: "Do you have parking?", answer: "Ask the resort team to confirm parking arrangements for your visit." }
        ]
    },
    amenities: {
        title: "Amenities",
        items: [
            { name: "Beach Area", description: "Relax beside the shore and enjoy the beachfront setting.", features: ["Beachfront", "Sun and sea views"] },
            { name: "Rooms & Villas", description: "Choose from accommodation options listed by the resort.", features: ["Room details", "Rates from the resort database"] },
            { name: "Function Hall", description: "Ask about hosting a celebration or group gathering.", features: ["Event venue", "Advance inquiry recommended"] },
            { name: "Food & Dining", description: "Enjoy food options during your stay at the resort.", features: ["Dining", "Ask about current service hours"] },
            { name: "Resort Facilities", description: "Shared facilities are available around the resort grounds.", features: ["Resort grounds", "Ask staff about access"] }
        ]
    },
    activities: {
        title: "Activities",
        items: [
            { name: "Banana Boat", description: "A group ride for guests looking for an exciting time on the water.", features: ["Minimum 4 guests", "Ages 10+", "15–20 minutes"], price: 500, unit: "person" },
            { name: "Jetski Rental", description: "Ride across the water on a rented jetski.", features: ["1–2 per unit", "Ages 18+ with ID", "30 minutes"], price: 1500, unit: "30 minutes" },
            { name: "Island Hopping", description: "Explore nearby islands and beaches by boat.", features: ["Minimum 6 guests", "Half or whole day", "Boat and guide"], price: 3000, unit: "boat" },
            { name: "Kayaking", description: "Paddle along the beachfront waters.", features: ["1–2 per kayak", "All ages", "30–60 minutes"], price: 300, unit: "kayak" },
            { name: "Snorkeling", description: "Explore the marine life near the shore.", features: ["Gear included", "All ages", "1–2 hours"], price: 400, unit: "person" },
            { name: "Beach Volleyball", description: "Enjoy a friendly game with family and friends.", features: ["Free use", "Suitable for groups", "Open daily"], price: 0, unit: "" },
            { name: "Beach Bonfire", description: "Spend the evening together around a beach bonfire.", features: ["Minimum 10 guests", "Setup included", "2–3 hours"], price: 2500, unit: "group" },
            { name: "Fishing Activity", description: "Enjoy a relaxing fishing experience by boat.", features: ["2–5 guests", "Fishing gear", "2–4 hours"], price: 2000, unit: "boat" }
        ]
    },
    location: {
        title: "Find Wavefront Beach Resort",
        address: "San Roque–Cababtuan Old Road, San Roque, Northern Samar 6415, Philippines",
        mapUrl: "https://maps.google.com/?q=San+Roque-Cababtuan+Old+Road,+San+Roque,+Northern+Samar+6415,+Philippines",
        directions: "Open directions in Google Maps",
        phone: "0975 631 9258",
        email: "wavefront.beachresort888@gmail.com",
        facebookPage: "Wavefront Beach Resort",
        businessHours: "Open daily",
        weeklyEvent: "Beach Party Night every Saturday"
    }
};

function createInformationResponse(resort, roomTypes, section) {
    if (!Object.prototype.hasOwnProperty.call(informationSections, section) && !["rooms", "function-hall"].includes(section)) {
        return null;
    }

    if (section === "rooms") {
        return {
            section,
            title: "Rooms & Villas",
            items: roomTypes
        };
    }

    if (section === "function-hall") {
        const items = roomTypes.filter(room => /function\s*hall|event\s*hall/i.test(room.room_name));
        return {
            section,
            title: "Function Hall",
            items,
            emptyMessage: "Function hall details have not been added to the resort room list yet. Please contact the resort to ask about the venue."
        };
    }

    return { section, ...informationSections[section], resort };
}

module.exports = { createInformationResponse };
