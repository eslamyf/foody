import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class TranslationService {
  currentLang = signal<'en' | 'ar'>('en');

  private translations: Record<'en' | 'ar', Record<string, string>> = {
    en: {
      // Navbar
      'nav.home': 'Home',
      'nav.menu': 'Menu',
      'nav.service': 'Service',
      'nav.reviews': 'Reviews',
      'nav.app': 'App',
      'nav.signin': 'Sign in',
      'nav.signout': 'Sign out',
      
      // Hero
      'hero.badge': '🚀 Fast Delivery in 30 mins',
      'hero.title': 'Enjoy Your Delicious',
      'hero.title_food': 'Food',
      'hero.desc': 'We will fill your tummy with delicious food with fast delivery. Experience premium quality meals crafted with passion and delivered with care.',
      'hero.ordernow': 'Order now',
      'hero.restaurants': 'Restaurants',
      'hero.customers': 'Customers',
      
      // Services
      'service.tag': 'OUR SERVICES',
      'service.title': 'Why Choose Us?',
      'service.easy': 'Easy to order',
      'service.easy_desc': 'You only need a few steps to order your favorite meals from the comfort of your home.',
      'service.fast': 'Fast delivery',
      'service.fast_desc': 'Our delivery heroes ensure your food arrives hot, fresh, and exceptionally fast.',
      'service.quality': 'Quality food',
      'service.quality_desc': 'We partner only with the top-rated hygienic kitchens and premium ingredients.',
      
      // Menu
      'menu.tag': 'OUR MENU',
      'menu.title': 'The Most Popular',
      'menu.add_to_cart': 'Add to Cart',
      'menu.no_items': 'No meals available in this category currently.',
      
      // Reviews
      'reviews.tag': 'TESTIMONIALS',
      'reviews.title': 'What They Say About Us',
      'reviews.title_accent': 'Say About Us',
      'reviews.text': 'Foody is the best. Besides the many and delicious meals, the service is also very good, especially in the very fast delivery. I highly recommend Foody to you.',
      'reviews.satisfied': '98% Satisfied',
      'reviews.name': 'Guy Hawkins',
      
      // App
      'app.tag': 'OUR APPLICATION',
      'app.title': 'Simple Way To',
      'app.title_order': 'Order Your Food',
      'app.desc': 'Discover food wherever and whenever and get your food delivered quickly. Download our app for exclusive offers and faster ordering.',
      
      // Newsletter
      'news.tag': 'OUR SUBSCRIBE',
      'news.title': 'Subscribe To Our Newsletter',
      'news.desc': 'Drop your email below to get daily updates, exclusive deals and the latest from Foody.',
      'news.placeholder': 'Enter your email address',
      'news.subscribe': 'Subscribe',
      
      // Footer
      'footer.desc': 'We fill your tummy with delicious food with fast delivery and premium quality services.',
      'footer.links': 'Quick Links',
      'footer.contact': 'Contact Us',
      'footer.rights': 'All rights reserved.',
      
      // Auth Pages
      'auth.back': 'Back to Home',
      'auth.welcome': 'Welcome back! 👋',
      'auth.no_account': "Don't have an account?",
      'auth.signup_free': 'Sign up free',
      'auth.email': 'Email Address',
      'auth.password': 'Password',
      'auth.remember': 'Remember me',
      'auth.forgot': 'Forgot password?',
      'auth.signin': 'Sign In',
      'auth.signin_loading': 'Signing In...',
      'auth.or': 'or continue with',
      'auth.new': 'New to Foody?',
      'auth.create_account': 'Create an account',
      'auth.register_title': 'Create your account',
      'auth.register_sub': 'Join Foody today!',
      'auth.step1': 'Step 1: Account Info',
      'auth.step2': 'Step 2: Details',
      'auth.step3': 'Step 3: Done',
      'auth.firstname': 'First Name',
      'auth.lastname': 'Last Name',
      'auth.phone': 'Phone Number',
      'auth.confirm_pass': 'Confirm Password',
      'auth.role': 'Account Type',
      'auth.role_customer': 'Customer',
      'auth.role_restaurant': 'Restaurant',
      'auth.role_delivery': 'Delivery',
      'auth.city': 'City',
      'auth.terms': 'I agree to the terms and privacy policy',
      'auth.next': 'Next Step',
      'auth.prev': 'Previous Step',
      'auth.register': 'Create Account',
      'auth.register_loading': 'Creating Account...',
      'auth.created': 'Account Created!',
      'auth.ready': 'Welcome to Foody! Your account is ready.',
      'auth.go_signin': 'Go to Sign In',
      'auth.already_account': 'Already have an account?',
      
      // Dashboard
      'db.customer': 'Customer',
      'db.restaurant': 'Restaurant Owner',
      'db.main': 'Main',
      'db.overview': 'Overview',
      'db.myorders': 'My Orders',
      'db.mybookings': 'My Bookings',
      'db.account': 'Account',
      'db.addresses': 'Addresses',
      'db.profile': 'Profile Settings',
      'db.signout': 'Sign Out',
      'db.hello': 'Hello',
      'db.welcome_desc': 'Track your orders, table bookings, and food updates in real-time.',
      'db.new_order': 'New Order',
      'db.total_orders': 'Total Orders',
      'db.active_orders': 'Pending/Active Orders',
      'db.confirmed_bookings': 'Confirmed Bookings',
      'db.paid_spend': 'Paid Spend',
      'db.active_status': 'Active Order Status',
      'db.placed': 'Placed',
      'db.preparing': 'Preparing',
      'db.ontheway': 'On the Way',
      'db.order_payment': 'Order Payment status',
      'db.total_cost': 'Total Cost',
      'db.recent_orders': 'Recent Orders',
      'db.recent_bookings': 'Recent Bookings',
      'db.view_all': 'View all',
      'db.no_orders': 'No orders recorded.',
      'db.no_bookings': 'No table bookings placed.',
      'db.history': 'Order History',
      'db.order_id': 'Order ID',
      'db.restaurant_col': 'Restaurant',
      'db.items': 'Items',
      'db.date': 'Date',
      'db.payment': 'Payment',
      'db.total': 'Total',
      'db.status': 'Status',
      'db.no_orders_placed': 'No orders placed yet.',
      'db.reservations': 'Reservations List',
      'db.booking_id': 'Booking ID',
      'db.time': 'Time',
      'db.guests': 'Guests',
      'db.no_reservations': 'No reservations booked yet.',
      'db.saved_addresses': 'Saved Addresses',
      'db.manage_addresses': 'Manage your delivery locations',
      'db.default': 'Default',
      'db.details': 'Account Details',
      'db.fullname': 'Full Name'
    },
    ar: {
      // Navbar
      'nav.home': 'الرئيسية',
      'nav.menu': 'قائمة الطعام',
      'nav.service': 'خدماتنا',
      'nav.reviews': 'الآراء',
      'nav.app': 'التطبيق',
      'nav.signin': 'تسجيل الدخول',
      'nav.signout': 'تسجيل الخروج',
      
      // Hero
      'hero.badge': '🚀 توصيل سريع خلال 30 دقيقة',
      'hero.title': 'استمتع بطعامك',
      'hero.title_food': 'اللذيذ',
      'hero.desc': 'سوف نملأ معدتك بالطعام اللذيذ مع خدمة توصيل سريعة للغاية. اختبر وجبات ذات جودة ممتازة تم إعدادها بشغف وعناية.',
      'hero.ordernow': 'اطلب الآن',
      'hero.restaurants': 'مطعم',
      'hero.customers': 'عميل سعيد',
      
      // Services
      'service.tag': 'خدماتنا',
      'service.title': 'لماذا تختارنا؟',
      'service.easy': 'سهولة الطلب',
      'service.easy_desc': 'تحتاج فقط إلى خطوات قليلة لطلب وجباتك المفضلة من راحة منزلك.',
      'service.fast': 'توصيل سريع',
      'service.fast_desc': 'يضمن أبطال التوصيل لدينا وصول طعامك ساخناً وطازجاً وبسرعة فائقة.',
      'service.quality': 'طعام عالي الجودة',
      'service.quality_desc': 'نحن نشترك فقط مع أفضل المطابخ الصحية ونستخدم مكونات ممتازة.',
      
      // Menu
      'menu.tag': 'قائمتنا',
      'menu.title': 'الأكثر شعبية',
      'menu.add_to_cart': 'أضف إلى السلة',
      'menu.no_items': 'لا توجد وجبات متاحة في هذا التصنيف حالياً.',
      
      // Reviews
      'reviews.tag': 'آراء العملاء',
      'reviews.title': 'ماذا يقولون عنا',
      'reviews.title_accent': 'يقولون عنا',
      'reviews.text': 'فودي هو الأفضل. بالإضافة إلى الوجبات المتنوعة واللذيذة، فإن الخدمة ممتازة أيضاً، لا سيما التوصيل السريع جداً. أنصحكم بشدة بتجربته.',
      'reviews.satisfied': '٩٨٪ عملاء سعداء',
      'reviews.name': 'جاي هوكينز',
      
      // App
      'app.tag': 'تطبيقنا',
      'app.title': 'طريقة سهلة',
      'app.title_order': 'لطلب طعامك',
      'app.desc': 'اكتشف الأطعمة أينما وكيفما كنت واحصل على طعامك سريعاً. حمل تطبيقنا لعروض حصرية وطلب أسرع.',
      
      // Newsletter
      'news.tag': 'اشترك معنا',
      'news.title': 'الاشتراك في النشرة الإخبارية',
      'news.desc': 'أدخل بريدك الإلكتروني أدناه للحصول على التحديثات اليومية والعروض الحصرية وآخر الأخبار من فودي.',
      'news.placeholder': 'أدخل بريدك الإلكتروني',
      'news.subscribe': 'اشترك الآن',
      
      // Footer
      'footer.desc': 'نملأ معدتك بالطعام اللذيذ مع خدمة توصيل سريعة ووجبات عالية الجودة.',
      'footer.links': 'روابط سريعة',
      'footer.contact': 'اتصل بنا',
      'footer.rights': 'جميع الحقوق محفوظة.',
      
      // Auth Pages
      'auth.back': 'العودة للرئيسية',
      'auth.welcome': 'مرحباً بعودتك! 👋',
      'auth.no_account': 'ليس لديك حساب؟',
      'auth.signup_free': 'سجل مجاناً الآن',
      'auth.email': 'البريد الإلكتروني',
      'auth.password': 'كلمة المرور',
      'auth.remember': 'تذكرني',
      'auth.forgot': 'نسيت كلمة المرور؟',
      'auth.signin': 'تسجيل الدخول',
      'auth.signin_loading': 'جاري الدخول...',
      'auth.or': 'أو المتابعة باستخدام',
      'auth.new': 'جديد في فودي؟',
      'auth.create_account': 'إنشاء حساب جديد',
      'auth.register_title': 'إنشاء حسابك الجديد',
      'auth.register_sub': 'انضم إلى فودي اليوم!',
      'auth.step1': 'الخطوة 1: الحساب',
      'auth.step2': 'الخطوة 2: البيانات',
      'auth.step3': 'الخطوة 3: النهاية',
      'auth.firstname': 'الاسم الأول',
      'auth.lastname': 'اسم العائلة',
      'auth.phone': 'رقم الهاتف',
      'auth.confirm_pass': 'تأكيد كلمة المرور',
      'auth.role': 'نوع الحساب',
      'auth.role_customer': 'عميل',
      'auth.role_restaurant': 'صاحب مطعم',
      'auth.role_delivery': 'طيار ديلفري',
      'auth.city': 'المدينة',
      'auth.terms': 'أوافق على الشروط وسياسة الخصوصية',
      'auth.next': 'الخطوة التالية',
      'auth.prev': 'الخطوة السابقة',
      'auth.register': 'إنشاء الحساب',
      'auth.register_loading': 'جاري إنشاء الحساب...',
      'auth.created': 'تم إنشاء الحساب بنجاح!',
      'auth.ready': 'مرحباً بك في فودي! حسابك جاهز للاستخدام.',
      'auth.go_signin': 'الانتقال لتسجيل الدخول',
      'auth.already_account': 'لديك حساب بالفعل؟',
      
      // Dashboard
      'db.customer': 'عميل',
      'db.restaurant': 'صاحب مطعم',
      'db.main': 'الرئيسي',
      'db.overview': 'نظرة عامة',
      'db.myorders': 'طلباتي',
      'db.mybookings': 'حجوزاتي',
      'db.account': 'الحساب',
      'db.addresses': 'العناوين',
      'db.profile': 'تعديل الملف الشخصي',
      'db.signout': 'تسجيل الخروج',
      'db.hello': 'مرحباً',
      'db.welcome_desc': 'تتبع طلباتك، حجوزات الطاولات، وحالة توصيل الطعام في الوقت الفعلي.',
      'db.new_order': 'طلب جديد',
      'db.total_orders': 'إجمالي الطلبات',
      'db.active_orders': 'الطلبات النشطة',
      'db.confirmed_bookings': 'الحجوزات المؤكدة',
      'db.paid_spend': 'الإنفاق المدفوع',
      'db.active_status': 'حالة الطلب النشط',
      'db.placed': 'تم الطلب',
      'db.preparing': 'جاري التحضير',
      'db.ontheway': 'في الطريق إليك',
      'db.order_payment': 'حالة دفع الطلب',
      'db.total_cost': 'التكلفة الإجمالية',
      'db.recent_orders': 'الطلبات الأخيرة',
      'db.recent_bookings': 'الحجوزات الأخيرة',
      'db.view_all': 'عرض الكل',
      'db.no_orders': 'لا توجد طلبات مسجلة.',
      'db.no_bookings': 'لا توجد حجوزات طاولات مسجلة.',
      'db.history': 'سجل الطلبات',
      'db.order_id': 'رقم الطلب',
      'db.restaurant_col': 'المطعم',
      'db.items': 'الوجبات',
      'db.date': 'التاريخ',
      'db.payment': 'الدفع',
      'db.total': 'الإجمالي',
      'db.status': 'الحالة',
      'db.no_orders_placed': 'لم تقم بأي طلبات بعد.',
      'db.reservations': 'قائمة الحجوزات',
      'db.booking_id': 'رقم الحجز',
      'db.time': 'الوقت',
      'db.guests': 'عدد الأفراد',
      'db.no_reservations': 'لا توجد طاولات محجوزة بعد.',
      'db.saved_addresses': 'العناوين المحفوظة',
      'db.manage_addresses': 'إدارة مواقع التوصيل الخاصة بك',
      'db.default': 'الافتراضي',
      'db.details': 'تفاصيل الحساب',
      'db.fullname': 'الاسم الكامل'
    }
  };

  constructor() {
    // Load saved lang or set default
    const saved = localStorage.getItem('foody_lang') as 'en' | 'ar';
    if (saved === 'en' || saved === 'ar') {
      this.setLang(saved);
    } else {
      this.setLang('en');
    }
  }

  setLang(lang: 'en' | 'ar') {
    this.currentLang.set(lang);
    localStorage.setItem('foody_lang', lang);
    
    // Update html direction & language attribute
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    
    // Add global body classes to handle rtl specifically
    if (lang === 'ar') {
      document.body.classList.add('rtl-mode');
    } else {
      document.body.classList.remove('rtl-mode');
    }
  }

  toggleLang() {
    this.setLang(this.currentLang() === 'en' ? 'ar' : 'en');
  }

  t(key: string): string {
    return this.translations[this.currentLang()][key] || key;
  }
}
