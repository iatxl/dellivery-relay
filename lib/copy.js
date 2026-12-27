// p selects English, Roman Hindi, Devanagari or Tamil. Brand names are supplied by the TMS.
export function pick(lang, ...choices) {
  return choices[["en", "hinglish", "hi", "ta"].indexOf(lang)] || choices[0];
}
export function copy(c, key) {
  const p = (...args) => pick(c.lang, ...args),
    b = c.n.brand;
  const slots = p(
    "Which day and slot work for you? Choose morning, afternoon or evening.",
    "Kaunsa din aur time theek hai? Subah, dopahar ya shaam?",
    "कौन सा दिन और समय ठीक रहेगा? सुबह, दोपहर या शाम?",
    "எந்த நாள், எந்த நேரம் வசதி? காலை, மதியம் அல்லது மாலை?",
  );
  const addr = p(
    "Please share your house or flat number, street, nearby landmark and 6-digit PIN.",
    "House ya flat number, gali, paas ka landmark aur 6 digit PIN bhejiye.",
    "मकान नंबर, गली, नज़दीकी पहचान और 6 अंकों का पिनकोड भेजें।",
    "வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம் மற்றும் 6 இலக்க பின்கோடு அனுப்புங்கள்.",
  );
  const text = {
    CUSTOMER_NOT_REACHABLE:
      p(
        "Our courier couldn’t reach you. We can try again.",
        "Courier aapse contact nahi kar paaya. Dobara delivery kar sakte hain.",
        "हम आपसे संपर्क नहीं कर पाए। हम फिर आ सकते हैं।",
        "உங்களைத் தொடர்பு கொள்ள முடியவில்லை. மீண்டும் வரலாம்.",
      ) +
      " " +
      slots,
    FUTURE_DELIVERY_REQUESTED:
      p(
        "You asked for a later delivery.",
        "Aapne baad mein delivery maangi thi.",
        "आपने बाद में डिलीवरी मांगी थी।",
        "பின்னர் டெலிவரி செய்யக் கேட்டிருந்தீர்கள்.",
      ) +
      " " +
      slots,
    ADDRESS_ISSUE:
      p(
        "Our courier couldn’t find the address.",
        "Courier ko address nahi mila.",
        "कूरियर को पता नहीं मिला।",
        "முகவரியைக் கண்டுபிடிக்க முடியவில்லை.",
      ) +
      " " +
      addr,
    COD_NOT_READY: p(
      "Cash wasn’t available at delivery. Would you like a secure payment link or another delivery slot?",
      "Delivery par cash nahi tha. Online payment link chahiye ya doosra slot?",
      "डिलीवरी के समय नकद नहीं था। ऑनलाइन भुगतान का लिंक चाहिए या नया समय?",
      "டெலிவரியின் போது பணம் இல்லை. ஆன்லைன் கட்டண இணைப்பு வேண்டுமா அல்லது வேறு நேரமா?",
    ),
    CUSTOMER_REFUSED: p(
      "The parcel was declined. Would you like another delivery attempt or should we return it?",
      "Parcel accept nahi hua. Dobara delivery chahiye ya return karein?",
      "पार्सल नहीं लिया गया। दोबारा डिलीवरी चाहिए या वापस भेजें?",
      "பார்சல் ஏற்கப்படவில்லை. மீண்டும் வரவா அல்லது திருப்பி அனுப்பவா?",
    ),
    intro: p(
      `Hi! This is Dellivery about your ${b} order.`,
      `Namaste! Dellivery se aapke ${b} order ke baare mein message hai.`,
      `नमस्ते! डेलिवरी से आपके ${b} ऑर्डर के बारे में संदेश है।`,
      `வணக்கம்! உங்கள் ${b} ஆர்டர் குறித்து Dellivery இலிருந்து பேசுகிறோம்.`,
    ),
    slots,
    addr,
    pin: p(
      "That PIN is invalid or outside our service area. Please send a different 6-digit PIN.",
      "Yeh PIN valid ya serviceable nahi hai. Doosra 6 digit PIN bhejiye.",
      "यह पिनकोड गलत है या यहाँ सेवा उपलब्ध नहीं है। दूसरा 6 अंकों का पिनकोड भेजें।",
      "இந்தப் பின்கோடு தவறானது அல்லது சேவை இல்லை. வேறு 6 இலக்க பின்கோடு அனுப்புங்கள்.",
    ),
    landmark: p(
      "What’s a nearby landmark?",
      "Paas ka landmark bataiye.",
      "पास में कौन सा पहचान स्थल है?",
      "அருகிலுள்ள அடையாளம் என்ன?",
    ),
    invalid: p(
      "Please choose today or one of the next three days, excluding Sundays.",
      "Aaj ya agle 3 din mein se chuniye. Sunday ko delivery nahi hai.",
      "आज से अगले तीन दिनों तक का दिन चुनें। रविवार को सेवा नहीं है।",
      "இன்று முதல் அடுத்த மூன்று நாட்களுக்குள் தேர்வு செய்யுங்கள். ஞாயிறு விடுமுறை.",
    ),
    rto: p(
      "Return this order to the sender?",
      "Is order ko wapas bhej dein?",
      "यह ऑर्डर वापस भेज दें?",
      "ஆர்டரைத் திருப்பி அனுப்பவா?",
    ),
    prepaid: p(
      "Switch this order from cash to prepaid and request a payment link?",
      "COD se prepaid karke payment link bhejein?",
      "नकद की जगह ऑनलाइन भुगतान का लिंक भेजें?",
      "பணத்திற்குப் பதில் ஆன்லைன் கட்டண இணைப்பை அனுப்பவா?",
    ),
    confirm: p(
      "Please reply Yes to confirm or send a correction.",
      "Confirm karne ke liye haan likhiye ya correction bhejiye.",
      "पुष्टि के लिए हाँ लिखें या बदलाव बताएं।",
      "உறுதி செய்ய ஆம் எனப் பதிலளிக்கவும் அல்லது திருத்தம் அனுப்பவும்.",
    ),
    cancel: p(
      "I haven’t changed anything. What would you like to do?",
      "Kuch badla nahi hai. Kya karna chahenge?",
      "कुछ नहीं बदला है। आप क्या करना चाहेंगे?",
      "எந்த மாற்றமும் செய்யவில்லை. என்ன செய்ய வேண்டும்?",
    ),
    done: p("Confirmed.", "Ho gaya.", "पुष्टि हो गई।", "உறுதி செய்யப்பட்டது."),
    returned: p(
      "We’ve marked your order for return. Thank you for letting us know.",
      "Return mark ho gaya. Batane ke liye dhanyavaad.",
      "ऑर्डर वापस भेजने के लिए दर्ज कर दिया है। धन्यवाद।",
      "ஆர்டர் திருப்பி அனுப்பப் பதிவு செய்யப்பட்டது. நன்றி.",
    ),
    paid: p(
      "Dellivery has sent the prepaid link separately. Payment is still pending.",
      "Prepaid link bhej diya hai. Payment abhi pending hai.",
      "ऑनलाइन भुगतान का लिंक भेजा गया है। भुगतान अभी बाकी है।",
      "கட்டண இணைப்பு அனுப்பப்பட்டது. பணம் செலுத்த வேண்டியுள்ளது.",
    ),
    abuse: p(
      "I’m sorry for the trouble. I’ll close this chat. You can contact Dellivery support for help.",
      "Takleef ke liye maafi. Chat band kar raha hoon. Help ke liye Dellivery support se sampark karein.",
      "असुविधा के लिए खेद है। चैट बंद कर रहे हैं। मदद के लिए डेलिवरी सहायता से संपर्क करें।",
      "சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறோம். உதவிக்கு Dellivery ஆதரவை அணுகவும்.",
    ),
    stop: p(
      "You’ve opted out. We won’t message you again.",
      "Aapke messages band kar diye hain. Ab aur message nahi aayega.",
      "आपके संदेश बंद कर दिए हैं। अब कोई संदेश नहीं आएगा।",
      "செய்திகள் நிறுத்தப்பட்டன. இனி செய்தி அனுப்ப மாட்டோம்.",
    ),
    handoff: p(
      "I’ve passed this to the delivery desk for review.",
      "Case delivery team ko de diya hai.",
      "मामला डिलीवरी टीम को भेज दिया है।",
      "டெலிவரி குழுவுக்கு அனுப்பியுள்ளேன்.",
    ),
    remind: p(
      "Just checking once. Would you still like help with this delivery?",
      "Ek baar yaad dila rahe hain. Delivery mein help chahiye?",
      "एक बार याद दिला रहे हैं। डिलीवरी में मदद चाहिए?",
      "ஒரு நினைவூட்டல். டெலிவரிக்கு உதவி வேண்டுமா?",
    ),
    safe: p(
      "I can’t offer refunds, discounts or free delivery. I can help with the delivery.",
      "Refund, discount ya free delivery offer nahi kar sakte. Delivery mein madad kar sakte hain.",
      "हम रिफंड, छूट या मुफ्त डिलीवरी नहीं दे सकते। डिलीवरी में मदद कर सकते हैं।",
      "பணம் திரும்ப, தள்ளுபடி அல்லது இலவச டெலிவரி வழங்க முடியாது. டெலிவரிக்கு உதவலாம்.",
    ),
    redirect: p(
      "I can help only with this parcel. Do you want to reschedule, fix the address, pay online or return it?",
      "Sirf delivery mein help kar sakte hain. Naya slot, address change, online payment ya return chahiye?",
      "मैं सिर्फ़ इस पार्सल में मदद कर सकता हूँ। नया समय, पता बदलना, ऑनलाइन भुगतान या वापसी चाहिए?",
      "இந்தப் பார்சலுக்கு மட்டும் உதவ முடியும். நேரம், முகவரி, ஆன்லைன் கட்டணம் அல்லது திருப்பி அனுப்ப வேண்டுமா?",
    ),
  };
  return text[key] || text.redirect;
}
export function summary(c) {
  const { body, action } = c.pending,
    p = (...a) => pick(c.lang, ...a);
  if (action === "reattempt")
    return (
      p("Delivery", "Delivery", "डिलीवरी", "டெலிவரி") +
      " " +
      body.date +
      " · " +
      {
        morning: p("morning", "subah", "सुबह", "காலை"),
        afternoon: p("afternoon", "dopahar", "दोपहर", "மதியம்"),
        evening: p("evening", "shaam", "शाम", "மாலை"),
      }[body.slot] +
      "."
    );
  if (action === "address_update")
    return (
      p("New address", "Naya address", "नया पता", "புதிய முகவரி") +
      " — " +
      [body.line1, body.landmark, body.city, body.pincode].join(", ") +
      "."
    );
  return copy(c, action);
}
