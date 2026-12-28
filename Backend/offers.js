const wavefrontOffers = [
    {
        slug: "deluxe-sea-villa-package",
        name: "Deluxe Sea Villa Package",
        tag: "Best Seller",
        category: "rooms",
        imageLabel: "Ocean view villa",
        imagePosition: "left center",
        description: "A relaxing stay with a private balcony and breakfast.",
        features: ["1 night", "Breakfast for 2", "Free Wi-Fi"],
        priceLabel: "₱7,500 / night",
        details: "Enjoy a quiet sea-view stay with a private balcony, comfortable villa amenities, and breakfast for two.",
        inclusions: ["One night in a Deluxe Sea Villa", "Breakfast for two guests", "Free Wi-Fi", "Private balcony"],
        validity: "Subject to room availability and resort confirmation.",
        terms: ["The package price is per night.", "Additional guests and services may have separate charges.", "Reservation dates are confirmed after the resort reviews your booking."]
    },
    {
        slug: "family-getaway-package",
        name: "Family Getaway Package",
        tag: "Family Deal",
        category: "group",
        imageLabel: "Family cottage stay",
        imagePosition: "center center",
        description: "A fun and relaxing beach break for the whole family.",
        features: ["2 days / 1 night", "Breakfast for 4", "Family accommodation"],
        priceLabel: "₱9,500 / night",
        details: "Spend a family break by the shore with an overnight stay, breakfast for four, and family-friendly accommodation.",
        inclusions: ["Two days and one night", "Breakfast for four guests", "Family-friendly accommodation"],
        validity: "Subject to room availability and resort confirmation.",
        terms: ["The package covers up to four guests.", "Additional guests may have separate charges.", "The resort will confirm the room and package details before booking."]
    },
    {
        slug: "barkada-beach-escape",
        name: "Barkada Beach Escape",
        tag: "Group Promo",
        category: "group",
        imageLabel: "Group beach trip",
        imagePosition: "right center",
        description: "Make memories with friends in a roomy beachfront stay.",
        features: ["2 days / 1 night", "6–8 guests", "Beach activities"],
        priceLabel: "₱12,000 / night",
        details: "Bring your group together for an overnight beach escape with room for six to eight guests and selected beach activities.",
        inclusions: ["Two days and one night", "Accommodation for six to eight guests", "Selected beach activities"],
        validity: "Subject to room availability and resort confirmation.",
        terms: ["The package is intended for six to eight guests.", "Activity schedules depend on weather and availability.", "Additional services may have separate charges."]
    },
    {
        slug: "romantic-getaway",
        name: "Romantic Getaway",
        tag: "Couple Special",
        category: "seasonal",
        imageLabel: "Romantic stay",
        imagePosition: "right center",
        description: "Celebrate a special moment beside the ocean.",
        features: ["1 night", "Room setup", "Breakfast for 2"],
        priceLabel: "₱8,000 / night",
        details: "Make a special occasion memorable with a prepared room setup and breakfast for two beside the sea.",
        inclusions: ["One night stay", "Romantic room setup", "Breakfast for two guests"],
        validity: "Subject to room availability and resort confirmation.",
        terms: ["Please share setup requests when contacting the resort.", "Decorations may vary based on availability.", "The package price is per night."]
    },
    {
        slug: "function-hall-package",
        name: "Function Hall Package",
        tag: "Event Package",
        category: "events",
        imageLabel: "Beachside function",
        imagePosition: "center center",
        description: "A flexible venue for birthdays, reunions, and company events.",
        features: ["4-hour venue", "Sound system", "Tables and chairs"],
        priceLabel: "Starts at ₱20,000",
        details: "Host a celebration or gathering in the resort function hall with basic event equipment included.",
        inclusions: ["Four-hour venue use", "Sound system", "Tables and chairs"],
        validity: "Event date and setup must be confirmed with the resort.",
        terms: ["The displayed starting price may change based on guest count and setup.", "Extra hours, catering, and custom equipment may cost extra.", "A separate event confirmation is required."]
    },
    {
        slug: "weekday-escape",
        name: "Weekday Escape",
        tag: "Weekday Promo",
        category: "seasonal",
        imageLabel: "Relaxing villa stay",
        imagePosition: "left center",
        description: "Save more when you book a weekday beach getaway.",
        features: ["1 night", "Breakfast included"],
        priceLabel: "Up to 25% OFF",
        details: "Plan a quieter weekday stay with breakfast. The final discount depends on the selected room and dates.",
        inclusions: ["One night stay", "Breakfast included"],
        validity: "Weekday dates only; availability and discount are confirmed by the resort.",
        terms: ["The discount applies only to eligible rooms and dates.", "The resort will confirm the final price before the reservation is paid.", "This offer cannot be combined with another promotion unless stated by the resort."]
    }
];

const wavefrontLimitedOffer = {
    slug: "summer-getaway-promo",
    name: "Summer Getaway Promo",
    tag: "Limited Time Offer",
    category: "seasonal",
    imageLabel: "Summer Getaway Promo · Up to 25% off",
    imagePosition: "center center",
    description: "Save on selected rooms and villas for a limited time.",
    features: ["Selected rooms and villas", "Up to 25% off", "Resort confirmation required"],
    priceLabel: "Up to 25% OFF",
    details: "A limited promotion for selected room and villa reservations. The resort will confirm eligible dates, rooms, and final pricing before payment.",
    inclusions: ["Discount on selected rooms or villas", "Booking support from the resort"],
    validity: "Limited availability. Ask the resort to confirm the current promotion dates.",
    terms: ["The discount is not guaranteed until the resort confirms the room and dates.", "The offer may not be combined with other promotions.", "A confirmed reservation is subject to the resort’s payment and cancellation policy."]
};

function listWavefrontOffers() {
    return {
        offers: wavefrontOffers.map(offer => ({ ...offer })),
        limitedOffer: { ...wavefrontLimitedOffer }
    };
}

function findWavefrontOffer(slug) {
    const offer = [...wavefrontOffers, wavefrontLimitedOffer].find(item => item.slug === slug);
    return offer ? { ...offer } : null;
}

module.exports = { listWavefrontOffers, findWavefrontOffer };
