// SAMPLE shop details and texts. From phase 2 they come from the Arena
// system (Settings and the new Website section), where you write your own.

export default {
  name: 'Arena Wear',
  announcement: {
    en: 'Cash on delivery all over Egypt · Pay by InstaPay',
    ar: 'الدفع عند الاستلام في كل مصر · أو بإنستاباي',
  },
  tagline: {
    en: 'Everyday streetwear, made to be worn hard.',
    ar: 'ستريت وير لكل يوم، معمول عشان يعيش.',
  },
  // Digits only, with the country code: 20 for Egypt.
  whatsapp: '201000000000',
  phone: '+20 100 000 0000',
  hours: { en: 'Every day, 12 pm – 10 pm', ar: 'كل يوم، من 12 الظهر لـ 10 بالليل' },
  store: {
    name: { en: 'The Arena Bottiqu', ar: 'بوتيك أرينا' },
    address: { en: 'Your store address shows here', ar: 'عنوان المحل بيظهر هنا' },
  },
  delivery: { en: '2–5 working days', ar: 'من 2 لـ 5 أيام عمل' },
  exchangeDays: 14,
  socials: { instagram: null, facebook: null, tiktok: null },
  about: {
    en: [
      'Arena Wear started with one idea: clothes you reach for every day should be made as well as the ones you save for special days.',
      'We design every piece ourselves and make it in small batches, in heavy fabrics that hold their shape and colour. When a batch sells out, the next one is made.',
      'Visit us at the Arena Bottiqu, or order here and pay when it arrives.',
    ],
    ar: [
      'أرينا وير بدأت بفكرة واحدة: اللبس اللي بتلبسه كل يوم لازم يكون معمول بنفس جودة اللبس اللي بتشيله للمناسبات.',
      'بنصمم كل قطعة بنفسنا وبنعملها على دفعات صغيرة، من خامات تقيلة بتحافظ على شكلها ولونها. ولما دفعة تخلص، بنعمل اللي بعدها.',
      'زورنا في بوتيك أرينا، أو اطلب من هنا وادفع لما الأوردر يوصلك.',
    ],
  },
  policies: {
    shipping: {
      title: { en: 'Shipping', ar: 'الشحن' },
      body: {
        en: [
          'We deliver to every governorate in Egypt. Orders arrive in 2–5 working days.',
          'The shipping price depends on your governorate and is shown at checkout, before you order.',
          'Pay the courier in cash when your order arrives, or pay before by InstaPay.',
        ],
        ar: [
          'بنوصل لكل محافظات مصر. الأوردر بيوصل في خلال 2 لـ 5 أيام عمل.',
          'سعر الشحن على حسب محافظتك، وبيظهر قبل ما تأكد الأوردر.',
          'ادفع للمندوب كاش لما الأوردر يوصل، أو ادفع قبلها بإنستاباي.',
        ],
      },
    },
    exchange: {
      title: { en: 'Exchanges and returns', ar: 'الاستبدال والاسترجاع' },
      body: {
        en: [
          'You can exchange a piece for another size or colour within 14 days of receiving it, as long as it is unworn and has its tags.',
          'Message us on WhatsApp with your order number to arrange it. You pay the shipping for the exchange.',
          'Pieces bought on sale can be exchanged but not returned.',
        ],
        ar: [
          'تقدر تبدل أي قطعة بمقاس أو لون تاني في خلال 14 يوم من استلامها، طالما متلبستش ولسه عليها التيكت.',
          'ابعتلنا على واتساب برقم الأوردر وهنرتبلك الاستبدال. مصاريف شحن الاستبدال عليك.',
          'القطع اللي عليها خصم تتبدل بس مترجعش.',
        ],
      },
    },
    privacy: {
      title: { en: 'Privacy', ar: 'الخصوصية' },
      body: {
        en: [
          'We use your name, phone and address only to deliver your order and to contact you about it.',
          'We never sell or share your details, except with the courier who delivers your order.',
        ],
        ar: [
          'بنستخدم اسمك وتليفونك وعنوانك بس عشان نوصلك الأوردر ونكلمك بخصوصه.',
          'مش بنبيع ولا بنشارك بياناتك مع حد، غير شركة الشحن اللي بتوصلك الأوردر.',
        ],
      },
    },
  },
}
