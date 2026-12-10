export function getProductExperience(product) {
  if (!product) return null;
  const cat = product.category || 'perfume';
  const slug = product.slug || '';

  // Category-tailored defaults with per-slug nuance
  if (cat === 'attar') {
    const notesParts = String(product.short_notes || '')
      .split(/[·•,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);
    const moodTags = [...notesParts, 'Alcohol-Free'];
    const isFresh = /(aquatic|marine|fruity|citrus|crisp|fresh|apple|berry)/i.test(
      `${product.format_label || ''} ${product.short_notes || ''}`
    );
    return {
      rating: '4.9',
      reviewCount: 120 + ((product.id || 1) * 13) % 90,
      moodTags,
      intensityLevel: isFresh ? 4 : 5,
      intensityLabel: isFresh ? 'Balanced & Crisp' : 'Rich & Long-Lasting',
      intensityDesc: `${product.short_notes || 'Pure concentrated botanical blend'} — crafted in 100% alcohol-free roll-on oil that melts smoothly onto skin.`,
      longevityHours: 12,
      longevityCurve: [38, 78, 94, 84, 62],
      longevityLabels: ['0h', '3h', '6h', '9h', '12h+'],
      longevityFaq:
        'Because pure attar is 100% alcohol-free concentrated oil, it melts into pulse points and lasts 10–12+ hours on skin and over 24 hours on cotton collars.',
      occasions: ['Daily Wear', 'Festive & Weddings', 'Gifting'],
      ratingBars: [91, 7, 2],
      projectionLevel: isFresh ? 'moderate' : 'strong',
      projectionLabel: isFresh ? 'Moderate' : 'Strong',
      projectionDesc: isFresh
        ? 'Crisp, clean aura noticed naturally without feeling heavy indoors.'
        : 'Rich, inviting trail that lingers effortlessly for hours.',
      wearTitle: 'Dab on pulse points for pure oil longevity',
      wearSteps: [
        'Apply directly on clean, moisturized pulse points',
        'Use 1–2 gentle swipes with the 6 ml roll-on bottle',
        'Let the oil warm naturally — never rub wrists together'
      ],
      wearSpots: [
        { id: 'wrists', label: 'Wrists', tip: 'Warm inner wrists gently diffuse attar notes as you move.' },
        { id: 'neck', label: 'Neck', tip: 'One light swipe below the jawline projects upward naturally.' },
        { id: 'ears', label: 'Behind ears', tip: 'Steady body heat keeps top and heart notes lingering all day.' },
        { id: 'collar', label: 'Collar / Cuff', tip: 'A tiny touch on fabric holds the base notes for 24+ hours.' }
      ],
      reviews: [
        {
          author: 'Rohan Desai',
          rating: 5,
          text: `${product.name} smells genuinely pure and smooth — zero alcohol sting, and the 6 ml roll-on glides easily.`,
          type: 'text'
        },
        {
          author: 'Zoya Khan',
          rating: 5,
          text: `The scent profile (${product.short_notes}) lasts all day on wrists and collars. Great value 6 ml glass bottle with box.`,
          type: 'photo',
          photo: product.image_url
        },
        {
          author: 'Karan Patel',
          rating: 5,
          text: 'Super convenient 6 ml pocket roll-on for travel and daily wear. Ordered 4 different attars in the Make Your Own Box combo!',
          type: 'text'
        }
      ]
    };
  }

  if (cat === 'solid_perfume') {
    return {
      rating: '4.8',
      reviewCount: 118,
      moodTags: ['Creamy Woods', 'Pocket Tin', 'Skin-Safe'],
      intensityLevel: 2,
      intensityLabel: 'Subtle & Intimate',
      intensityDesc: 'Soft beeswax-and-jojoba balm that sits close to the skin for personal calm.',
      longevityHours: 6,
      longevityCurve: [30, 72, 85, 64, 40],
      longevityLabels: ['0h', '1.5h', '3h', '4.5h', '6h'],
      longevityFaq:
        'Lasts 5–6 hours per application. The 12 gm brushed-brass tin slips into any pocket or handbag for effortless touch-ups.',
      occasions: ['Daily Commute & Flights', 'Office & Close Meetings', 'Layering Base'],
      ratingBars: [85, 12, 3],
      projectionLevel: 'intimate',
      projectionLabel: 'Close to skin',
      projectionDesc: 'Designed as an intimate personal scent bubble for office, flights, and daily wear.',
      wearTitle: 'Warm with fingertips and glide on skin',
      wearSteps: [
        'Swirl a clean fingertip gently over the balm surface',
        'Tap lightly onto wrists, collarbones, or behind ears',
        'Reapply anytime during travel — spill-proof & TSA-friendly'
      ],
      wearSpots: [
        { id: 'wrists', label: 'Wrists', tip: 'Nourishing beeswax and jojoba moisturize while scenting.' },
        { id: 'neck', label: 'Collarbone', tip: 'Creates a soft warm sandalwood halo under shirts.' },
        { id: 'ears', label: 'Behind ears', tip: 'Ideal discreet spot for meetings and close conversations.' },
        { id: 'beard', label: 'Hair / Ends', tip: 'A tiny dab locks in creamy vanilla-cedar softness.' }
      ],
      reviews: [
        {
          author: 'Ananya Iyer',
          rating: 5,
          text: 'Zero spill risk in my work tote and smells like pure calming Mysore sandalwood.',
          type: 'text'
        },
        {
          author: 'Devansh Shah',
          rating: 5,
          text: 'The 12 gm brass tin looks super premium. Great layering base underneath Eau de Parfum.',
          type: 'photo',
          photo: product.image_url
        }
      ]
    };
  }

  if (cat === 'car_freshener') {
    return {
      rating: '4.9',
      reviewCount: 164,
      moodTags: ['Fresh Cabin', 'Wood Diffuser', 'Zero Headache'],
      intensityLevel: 3,
      intensityLabel: 'Balanced Cabin',
      intensityDesc: 'Steady natural diffusion through the beechwood cap without harsh synthetic bursts.',
      longevityHours: 45,
      longevityUnit: 'days',
      longevityCurve: [55, 88, 92, 76, 58],
      longevityLabels: ['Day 1', 'Day 10', 'Day 20', 'Day 35', 'Day 45+'],
      longevityFaq:
        '8 ml diffuses smoothly for up to 35 days; 10 ml lasts up to 45–50 days depending on cabin sunlight and airflow.',
      occasions: ['Daily Car Commute', 'Long Highway Drives', 'AC Cabin Freshness'],
      ratingBars: [89, 9, 2],
      projectionLevel: 'moderate',
      projectionLabel: 'Fills Cabin Evenly',
      projectionDesc: 'Reaches both front and rear seats gently without overwhelming passengers.',
      wearTitle: 'Hang, tilt once, and let the wood diffuse',
      wearSteps: [
        'Unscrew the wooden cap and remove the inner plastic stopper',
        'Screw the wood cap back tightly and tilt upside down for 3 seconds',
        'Hang from your rear-view mirror; re-tilt once a week to refresh'
      ],
      wearSpots: [
        { id: 'mirror', label: 'Rear-view Mirror', tip: 'Gentle AC airflow carries bergamot & cedar through the cabin.' },
        { id: 'vent', label: 'Near AC Vent', tip: 'Slightly warmer or faster airflow boosts fragrance throw.' },
        { id: 'wardrobe', label: 'Closet / Linen', tip: 'Also works beautifully hung inside closed wardrobes.' }
      ],
      reviews: [
        {
          author: 'Siddharth Rao',
          rating: 5,
          text: 'Finally a car perfume that smells like a luxury cologne instead of cheap chemical spray.',
          type: 'photo',
          photo: product.image_url
        },
        {
          author: 'Neha Verma',
          rating: 5,
          text: 'Picked the 10 ml variant — 5 weeks in and my car still smells crisp every morning.',
          type: 'text'
        }
      ]
    };
  }

  // Eau de Parfum defaults (Serein, Afterglow, Velvet Moss, etc.)
  const isAfterglow = slug.includes('afterglow');
  const isMoss = slug.includes('velvet');

  return {
    rating: isAfterglow ? '4.9' : '4.8',
    reviewCount: isAfterglow ? 238 : isMoss ? 172 : 212,
    moodTags: isAfterglow
      ? ['Warm', 'Golden Amber', 'Evening']
      : isMoss
      ? ['Fresh', 'Earthy', 'Calm']
      : ['Floral', 'Luminous', 'Soft'],
    intensityLevel: isAfterglow ? 4 : 3,
    intensityLabel: isAfterglow ? 'Intense' : 'Moderate',
    intensityDesc: isAfterglow
      ? 'Bold, enveloping golden amber that leaves a memorable evening trail.'
      : 'Balanced, noticeable and never loud — effortless from morning to dinner.',
    longevityHours: isAfterglow ? 10 : 8,
    longevityCurve: [35, 82, 92, 74, 48],
    longevityLabels: ['0h', '2h', '4h', '6h', '8h+'],
    longevityFaq: isAfterglow
      ? 'Up to 10 hours on skin. The rich amber and sandalwood dry-down lingers softly on scarves and jackets well into the next day.'
      : 'Up to 8 hours on skin. The cashmere wood and musk dry-down stays soft on fabric well into the evening.',
    occasions: isAfterglow
      ? ['Date Nights & Evenings', 'Cooler Weather', 'Statement Trail']
      : isMoss
      ? ['Office & Crisp Days', 'Monsoon & Spring', 'Clean Signature']
      : ['All-Day Signature', 'Brunch & Studio', 'Spring & Summer'],
    ratingBars: isAfterglow ? [90, 8, 2] : [87, 10, 3],
    projectionLevel: isAfterglow ? 'strong' : 'moderate',
    projectionLabel: isAfterglow ? 'Arm’s length+' : 'Moderate',
    projectionDesc: isAfterglow
      ? 'Creates a warm aura within arm’s reach that turns heads naturally.'
      : 'Noticed by people close to you, never overpowering a room.',
    wearTitle: 'Spray it for the best experience',
    wearSteps: [
      'Spray on clean, dry skin right after a shower',
      'Hold the atomizer 10–15 cm away for an even mist',
      'Let it dry naturally on skin — never rub wrists together'
    ],
    wearSpots: [
      { id: 'wrists', label: 'Wrists', tip: 'Pulse heat lifts the top rose & citrus notes gently.' },
      { id: 'neck', label: 'Neck', tip: 'Two light mists on each side create a balanced scent trail.' },
      { id: 'ears', label: 'Behind ears', tip: 'Ideal warm zone for long-lasting heart-note bloom.' },
      { id: 'chest', label: 'Chest / Shirt', tip: 'Fabric holds the dry-down musk and woods longest.' }
    ],
    reviews: [
      {
        author: 'Anjali S.',
        rating: 5,
        text: 'Smells like a calm morning garden. Soft when I put it on, and I still catch it on my scarf in the evening.',
        type: 'text'
      },
      {
        author: 'Kabir M.',
        rating: 5,
        text: 'Looks even better in person — the bottle weight and atomizer mist feel truly luxury. Gifted one already.',
        type: 'photo',
        photo: product.image_url
      },
      {
        author: 'Meera R.',
        rating: 5,
        text: 'Started with the 15 ml travel bottle and immediately came back for the 50 ml size.',
        type: 'text'
      }
    ]
  };
}
