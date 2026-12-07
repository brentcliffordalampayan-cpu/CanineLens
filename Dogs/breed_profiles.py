"""Structured care and temperament profiles for the model's 70 classes."""

_PROFILE_DATA = {
    "Afghan": ("Hound", "Large", "High", "High", ["Independent", "Elegant", "Sensitive"]),
    "African Wild Dog": ("Wild Canid", "Large", "Very High", "Low", ["Social", "Athletic", "Alert"]),
    "Airedale": ("Terrier", "Large", "High", "Moderate", ["Confident", "Clever", "Outgoing"]),
    "American Hairless": ("Terrier", "Small", "Moderate", "Low", ["Lively", "Alert", "Affectionate"]),
    "American Spaniel": ("Sporting", "Medium", "High", "High", ["Cheerful", "Gentle", "People-oriented"]),
    "Basenji": ("Hound", "Small", "High", "Low", ["Curious", "Independent", "Alert"]),
    "Basset": ("Hound", "Medium", "Moderate", "Low", ["Easygoing", "Patient", "Sociable"]),
    "Beagle": ("Hound", "Small", "High", "Low", ["Friendly", "Curious", "Merry"]),
    "Bearded Collie": ("Herding", "Medium", "Very High", "High", ["Bouncy", "Intelligent", "Sociable"]),
    "Bermaise": ("Working", "Large", "Moderate", "High", ["Affectionate", "Calm", "Loyal"]),
    "Bichon Frise": ("Non-Sporting", "Small", "Moderate", "High", ["Cheerful", "Playful", "Gentle"]),
    "Blenheim": ("Toy", "Small", "Moderate", "High", ["Affectionate", "Friendly", "Gentle"]),
    "Bloodhound": ("Hound", "Large", "High", "Moderate", ["Determined", "Patient", "Affectionate"]),
    "Bluetick": ("Hound", "Large", "High", "Low", ["Energetic", "Devoted", "Confident"]),
    "Border Collie": ("Herding", "Medium", "Very High", "Moderate", ["Intelligent", "Focused", "Energetic"]),
    "Borzoi": ("Hound", "Large", "High", "High", ["Gentle", "Independent", "Quiet"]),
    "Boston Terrier": ("Non-Sporting", "Small", "Moderate", "Low", ["Friendly", "Lively", "Bright"]),
    "Boxer": ("Working", "Large", "High", "Low", ["Playful", "Loyal", "Confident"]),
    "Bull Mastiff": ("Working", "Giant", "Moderate", "Low", ["Steady", "Protective", "Affectionate"]),
    "Bull Terrier": ("Terrier", "Medium", "High", "Low", ["Playful", "Outgoing", "Strong-willed"]),
    "Bulldog": ("Non-Sporting", "Medium", "Moderate", "Low", ["Calm", "Friendly", "Determined"]),
    "Cairn": ("Terrier", "Small", "High", "Moderate", ["Curious", "Cheerful", "Confident"]),
    "Chihuahua": ("Toy", "Small", "Moderate", "Low", ["Alert", "Loyal", "Bold"]),
    "Chinese Crested": ("Toy", "Small", "Moderate", "Moderate", ["Lively", "Affectionate", "Alert"]),
    "Chow": ("Non-Sporting", "Large", "Moderate", "High", ["Independent", "Loyal", "Dignified"]),
    "Clumber": ("Sporting", "Large", "Moderate", "High", ["Gentle", "Steady", "Affectionate"]),
    "Cockapoo": ("Companion", "Small", "High", "High", ["Sociable", "Playful", "Intelligent"]),
    "Cocker": ("Sporting", "Medium", "High", "High", ["Merry", "Gentle", "Eager"]),
    "Collie": ("Herding", "Large", "High", "High", ["Loyal", "Sensitive", "Intelligent"]),
    "Corgi": ("Herding", "Small", "High", "Moderate", ["Outgoing", "Alert", "Clever"]),
    "Coyote": ("Wild Canid", "Medium", "Very High", "Low", ["Wary", "Adaptable", "Independent"]),
    "Dalmation": ("Non-Sporting", "Large", "Very High", "Low", ["Athletic", "Outgoing", "Alert"]),
    "Dhole": ("Wild Canid", "Medium", "Very High", "Low", ["Social", "Vocal", "Athletic"]),
    "Dingo": ("Wild Canid", "Medium", "Very High", "Low", ["Independent", "Alert", "Resourceful"]),
    "Doberman": ("Working", "Large", "Very High", "Low", ["Loyal", "Watchful", "Intelligent"]),
    "Elk Hound": ("Hound", "Large", "High", "High", ["Bold", "Loyal", "Independent"]),
    "French Bulldog": ("Non-Sporting", "Small", "Moderate", "Low", ["Playful", "Adaptable", "Affectionate"]),
    "German Sheperd": ("Herding", "Large", "Very High", "Moderate", ["Loyal", "Confident", "Intelligent"]),
    "Golden Retriever": ("Sporting", "Large", "High", "High", ["Friendly", "Reliable", "Eager"]),
    "Great Dane": ("Working", "Giant", "Moderate", "Low", ["Gentle", "Patient", "Friendly"]),
    "Great Perenees": ("Working", "Giant", "Moderate", "High", ["Calm", "Patient", "Protective"]),
    "Greyhound": ("Hound", "Large", "High", "Low", ["Gentle", "Quiet", "Independent"]),
    "Groenendael": ("Herding", "Large", "Very High", "High", ["Alert", "Loyal", "Hardworking"]),
    "Irish Spaniel": ("Sporting", "Large", "Very High", "Moderate", ["Playful", "Clever", "Energetic"]),
    "Irish Wolfhound": ("Hound", "Giant", "Moderate", "Moderate", ["Gentle", "Patient", "Dignified"]),
    "Japanese Spaniel": ("Toy", "Small", "Moderate", "High", ["Sensitive", "Charming", "Affectionate"]),
    "Komondor": ("Working", "Large", "Moderate", "High", ["Independent", "Protective", "Calm"]),
    "Labradoodle": ("Companion", "Large", "High", "High", ["Friendly", "Sociable", "Intelligent"]),
    "Labrador": ("Sporting", "Large", "High", "Moderate", ["Outgoing", "Kind", "Energetic"]),
    "Lhasa": ("Non-Sporting", "Small", "Moderate", "High", ["Watchful", "Independent", "Loyal"]),
    "Malinois": ("Herding", "Large", "Very High", "Low", ["Driven", "Alert", "Confident"]),
    "Maltese": ("Toy", "Small", "Moderate", "High", ["Gentle", "Playful", "Affectionate"]),
    "Mex Hairless": ("Non-Sporting", "Medium", "Moderate", "Low", ["Calm", "Loyal", "Alert"]),
    "Newfoundland": ("Working", "Giant", "Moderate", "High", ["Gentle", "Patient", "Devoted"]),
    "Pekinese": ("Toy", "Small", "Moderate", "High", ["Self-assured", "Loyal", "Independent"]),
    "Pit Bull": ("Terrier", "Medium", "High", "Low", ["Affectionate", "Confident", "Playful"]),
    "Pomeranian": ("Toy", "Small", "High", "High", ["Lively", "Curious", "Bold"]),
    "Poodle": ("Non-Sporting", "Medium", "High", "High", ["Intelligent", "Athletic", "Alert"]),
    "Pug": ("Toy", "Small", "Moderate", "Low", ["Charming", "Playful", "Sociable"]),
    "Rhodesian": ("Hound", "Large", "High", "Low", ["Dignified", "Athletic", "Independent"]),
    "Rottweiler": ("Working", "Large", "High", "Moderate", ["Confident", "Loyal", "Steady"]),
    "Saint Bernard": ("Working", "Giant", "Moderate", "High", ["Gentle", "Patient", "Friendly"]),
    "Schnauzer": ("Terrier", "Medium", "High", "High", ["Spirited", "Intelligent", "Watchful"]),
    "Scotch Terrier": ("Terrier", "Small", "High", "High", ["Independent", "Confident", "Alert"]),
    "Shar_Pei": ("Non-Sporting", "Medium", "Moderate", "Low", ["Calm", "Loyal", "Independent"]),
    "Shiba Inu": ("Non-Sporting", "Small", "High", "Moderate", ["Alert", "Independent", "Confident"]),
    "Shih-Tzu": ("Toy", "Small", "Moderate", "High", ["Affectionate", "Outgoing", "Playful"]),
    "Siberian Husky": ("Working", "Large", "Very High", "High", ["Outgoing", "Energetic", "Independent"]),
    "Vizsla": ("Sporting", "Large", "Very High", "Low", ["Affectionate", "Energetic", "Gentle"]),
    "Yorkie": ("Toy", "Small", "High", "High", ["Bold", "Lively", "Affectionate"]),
}

_WILD_CANIDS = {"African Wild Dog", "Coyote", "Dhole", "Dingo"}


def _care_note(name, size, energy, grooming):
    if name in _WILD_CANIDS:
        return (
            "This is a wild canid, not a domestic breed; do not keep it as a pet. "
            "Its welfare requires licensed wildlife professionals, specialized habitat, and expert veterinary care."
        )

    coat_care = {
        "Low": "Brush the coat weekly and check the ears, skin, and nails during routine grooming.",
        "Moderate": "Brush several times each week and schedule routine coat and nail checks.",
        "High": "Brush thoroughly several times a week and plan regular professional coat care to prevent matting.",
    }[grooming]
    exercise = {
        "Moderate": "Provide daily walks and play, with a comfortable indoor resting space.",
        "High": "Plan daily brisk walks and enriching play, plus a secure, weather-sheltered place to rest.",
        "Very High": "Provide sustained daily exercise and training enrichment, with secure fencing and a sheltered indoor rest area.",
    }[energy]
    if size == "Giant":
        exercise += " Protect joints by managing weight and avoiding strenuous exercise while growing."
    return f"{coat_care} {exercise}"


BREED_PROFILES = {
    name: {
        "group": group,
        "size": size,
        "energy": energy,
        "grooming": grooming,
        "temperament": list(temperament),
        "care_note": _care_note(name, size, energy, grooming),
    }
    for name, (group, size, energy, grooming, temperament) in _PROFILE_DATA.items()
}

_NORMALIZED_PROFILES = {
    " ".join(name.replace("_", " ").casefold().split()): profile
    for name, profile in BREED_PROFILES.items()
}


def get_breed_profile(breed_name):
    """Return a profile for a model class label, or None when it is unknown."""
    if not isinstance(breed_name, str):
        return None
    normalized_name = " ".join(breed_name.replace("_", " ").casefold().split())
    return _NORMALIZED_PROFILES.get(normalized_name)
