// #region Localization Types & Storage Helpers
export type Language = 'en' | 'am';

const LANG_STORAGE_KEY = 'wedding_lang_v1';

export interface ScheduleStepCopy {
  time: string;
  title: string;
  description: string;
}

export interface TranslationBundle {
  nav: {
    invitation: string;
    rsvp: string;
    schedule: string;
    gallery: string;
    guestbook: string;
    sendWishes: string;
  };
  theme: {
    switchToDark: string;
    switchToLight: string;
    darkLabel: string;
    lightLabel: string;
  };
  music: {
    labelOn: string;
    labelOff: string;
    muteAria: string;
    unmuteAria: string;
  };
  intro: {
    postLabel: string;
    tapFlapHint: string;
    flapAriaLabel: string;
    amharicQr: string;
    amharicDefault: string;
    welcomeQr: string;
    saveTheDate: string;
    slidePrompt: string;
    opening: string;
    skipIntro: string;
  };
  invitation: {
    qrPill: string;
    amharicBlessing: string;
    eyebrow: string;
    verse: string;
    dateTimeLabel: string;
    venueLabel: string;
    dressCodeLabel: string;
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
    addToCalendar: string;
    openMap: string;
    sharePhotosWishes: string;
    liveTodayBanner: string;
  };
  rsvp: {
    eyebrow: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    passcodeLabel: string;
    passcodeHint: string;
    attendanceLabel: string;
    attendingYes: string;
    attendingAfar: string;
    partySizeLabel: string;
    submitIdle: string;
    submitBusy: string;
    savedTitle: string;
    savedBadge: string;
    savedUniqueNote: string;
    savedDuplicateMergedNote: string;
    savedYesTail: string;
    savedAfarTail: string;
    guestWord: string;
    guestsWord: string;
    updateBtn: string;
    cancelEditBtn: string;
    errEnterName: string;
    errChooseStatus: string;
  };
  schedule: {
    eyebrow: string;
    title: string;
    steps: ScheduleStepCopy[];
  };
  gallery: {
    eyebrow: string;
    title: string;
    subtitle: string;
    allTab: string;
    photoshootTab: string;
    memoriesTab: string;
    tapToEnlarge: string;
    prev: string;
    next: string;
    playSlideshow: string;
    pauseSlideshow: string;
    close: string;
    prevPhoto: string;
    nextPhoto: string;
    downloadPhoto: string;
  };
  wishForm: {
    eyebrow: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    passcodeLabel: string;
    passcodeHint: string;
    wishLabel: string;
    wishHintLead: string;
    wishPlaceholder: string;
    photoLabel: string;
    photoHintMaxLead: string;
    photoHintMaxTail: string;
    submitIdle: string;
    submitBusy: string;
    successTitle: string;
    successLead: string;
    successPhotoMiddle: string;
    successTail: string;
    sendAnother: string;
    errEnterName: string;
    errWriteOrAttach: string;
    confirmTitle: string;
    confirmSubtitle: string;
    confirmSendBtn: string;
    confirmEditBtn: string;
    stopUploadBtn: string;
    discardAllBtn: string;
    changePhotoBtn: string;
    uploadStoppedNotice: string;
    confirmPhotosCountTail: string;
    uploadingBatchLead: string;
    uploadingBatchOf: string;
    dropzoneTitle: string;
    dropzoneHint: string;
    dropzoneAddMore: string;
  };
  guestbook: {
    mySentEyebrow: string;
    mySentTitle: string;
    mySentSubtitle: string;
    ofWord: string;
    guestbookEyebrow: string;
    guestbookTitle: string;
    guestbookSubtitleEmpty: string;
    guestbookSubtitleCountTail: string;
    loading: string;
    empty: string;
    photoFallback: string;
    playWishes: string;
    pauseWishes: string;
    prev: string;
    next: string;
    onePhoto: string;
    manyPhotosTail: string;
    justNow: string;
    seeMore: string;
    seeLess: string;
    attendanceYesBadge: string;
    attendanceAfarBadge: string;
  };
  footer: {
    sub: string;
  };
}

export function resolveInitialLanguage(): Language {
  const paramLang = new URLSearchParams(window.location.search).get('lang')?.trim().toLowerCase();
  if (paramLang === 'am' || paramLang === 'en') {
    return paramLang;
  }
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'am' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access failures
  }
  return 'en';
}

export function saveLanguagePreference(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access failures
  }
}
// #endregion

// #region English & Amharic Translation Dictionaries
export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  en: {
    nav: {
      invitation: 'Invitation',
      rsvp: 'RSVP',
      schedule: 'Schedule',
      gallery: 'Photos',
      guestbook: 'Guestbook',
      sendWishes: 'Send Wishes',
    },
    theme: {
      switchToDark: 'Switch to dark mode',
      switchToLight: 'Switch to light mode',
      darkLabel: 'Dark',
      lightLabel: 'Light',
    },
    music: {
      labelOn: 'Music',
      labelOff: 'Muted',
      muteAria: 'Mute wedding background music',
      unmuteAria: 'Play wedding background music',
    },
    intro: {
      postLabel: 'Miki weds Jerry',
      tapFlapHint: 'Tap the upper fold to open',
      flapAriaLabel: 'Open wedding invitation envelope for Miki weds Jerry',
      amharicQr: 'የደስታችን ተካፋይ ለመሆን ስለተገኙ ደስ ብሎናል',
      amharicDefault: 'በዚህ ልዩ ቀን ከእኛ ጋር ስለተገኛችሁ እናመሰግናለን',
      welcomeQr: 'We are so glad you are here to share in our joy',
      saveTheDate: 'Thank you for being here with us on this special day',
      slidePrompt: 'Slide to Open →',
      opening: 'Opening Invitation…',
      skipIntro: 'Skip intro',
    },
    invitation: {
      qrPill: 'Scanned with QR Code · Welcome',
      amharicBlessing: 'Thank you for being here with us.',
      eyebrow: 'We are happy you are with us on our joyous day.',
      verse:
        'Joyfully invite you to share in our love, laughter, and timeless memories as we begin our next chapter together with God.',
      dateTimeLabel: 'Date & Time',
      venueLabel: 'Venue',
      dressCodeLabel: 'Dress Code',
      days: 'Days',
      hours: 'Hours',
      minutes: 'Min',
      seconds: 'Sec',
      addToCalendar: 'Add to Calendar',
      openMap: 'Open Venue Map',
      sharePhotosWishes: 'Share Photos & Wishes',
      liveTodayBanner: 'Let us celebrate Happily Together Today · Share Your Photos Below!',
    },
    rsvp: {
      eyebrow: 'RSVP · Kindly Reply',
      title: 'Will You Join Us?',
      subtitle: 'Let us know ahead of time so we can welcome you and plan seating joyfully.',
      nameLabel: 'Your Name / Family Name',
      namePlaceholder: 'e.g., Salem & Family',
      passcodeLabel: 'Event Passcode',
      passcodeHint: 'Printed beneath the QR code on your invitation card.',
      attendanceLabel: 'Your Attendance',
      attendingYes: 'Attending in Person',
      attendingAfar: 'Celebrating from Afar',
      partySizeLabel: 'Number of Guests Attending',
      submitIdle: 'Confirm RSVP',
      submitBusy: 'Saving RSVP…',
      savedTitle: 'Your RSVP Is Already Confirmed',
      savedBadge: 'Confirmed · Single Entry Recorded',
      savedUniqueNote:
        'Only one RSVP is kept per guest or family so there are no duplicate confirmations.',
      savedDuplicateMergedNote:
        'An earlier confirmation for this guest or family was found and updated without creating a duplicate.',
      savedYesTail: 'is confirmed attending in person',
      savedAfarTail: 'is celebrating with us from afar',
      guestWord: 'guest',
      guestsWord: 'guests',
      updateBtn: 'Change My RSVP',
      cancelEditBtn: 'Keep Confirmed RSVP',
      errEnterName: 'Please enter your name before confirming.',
      errChooseStatus: 'Please choose whether you are attending in person or from afar.',
    },
    schedule: {
      eyebrow: 'The Celebration',
      title: 'Wedding Day Timeline',
      steps: [
        {
          time: '08:30 AM',
          title: 'Guest Arrival & Garden Welcome',
          description: 'Refreshments beneath the olive grove and QR memory wall check-in.',
        },
        {
          time: '12:30 PM',
          title: 'Wedding Ceremony',
          description: 'Vows exchanged in the sunlit courtyard surrounded by family and friends.',
        },
        {
          time: '03:00 PM',
          title: 'Golden Hour Portraits & Cocktails',
          description: 'Acoustic strings, aperitifs, and candid guest photos.',
        },
        {
          time: '04:00 PM',
          title: 'Candlelit Dinner & Toasts',
          description: 'Shared feast, heartfelt speeches, and warm wishes.',
        },
        {
          time: '08:00 PM',
          title: 'First Dance & Celebration',
          description: 'Evening dancing under courtyard fairy lights until midnight.',
        },
      ],
    },
    gallery: {
      eyebrow: 'Our Journey in Frames',
      title: 'Photoshoot & Memorable Moments',
      subtitle: 'Flip through our wedding album one frame at a time, or tap any photo to zoom in.',
      allTab: 'All Bride and Groom Pictures',
      photoshootTab: 'Photoshoot',
      memoriesTab: 'Memorable Pictures',
      tapToEnlarge: 'Tap to enlarge',
      prev: '← Prev',
      next: 'Next →',
      playSlideshow: 'Play Slideshow',
      pauseSlideshow: 'Pause Slideshow',
      close: 'Close',
      prevPhoto: '← Previous',
      nextPhoto: 'Next →',
      downloadPhoto: 'Download',
    },
    wishForm: {
      eyebrow: 'Guestbook & Original Photos',
      title: 'Send Your Wishes & Pictures',
      subtitle: 'Photos are archived in full original quality and delivered straight to the couple.',
      nameLabel: 'Your Name',
      namePlaceholder: 'e.g., Nigussie / Haile',
      passcodeLabel: 'Event Passcode',
      passcodeHint: 'Printed beneath the QR code on your table card.',
      wishLabel: 'Your Wedding Wish',
      wishHintLead: 'Share a blessing, toast, or favorite memory',
      wishPlaceholder: 'Wishing you a lifetime of joy and adventure...',
      photoLabel: 'Attach Original-Quality Photos',
      photoHintMaxLead: 'Up to',
      photoHintMaxTail: 'MB max each · JPEG, PNG, WebP, HEIC',
      submitIdle: 'Send Wish & Original Photos',
      submitBusy: 'Uploading Originals & Sending…',
      successTitle: 'Thank you for celebrating with us!',
      successLead: 'Your wish',
      successPhotoMiddle: 'original photo(s)',
      successTail: 'have been safely delivered.',
      sendAnother: 'Send Another Wish or Photo',
      errEnterName: 'Please enter your name before sending.',
      errWriteOrAttach: 'Please write a wedding wish or attach at least one photo.',
      confirmTitle: 'Confirm Before Sending',
      confirmSubtitle: 'Please review your wish and photos. You can still swap photos or cancel.',
      confirmSendBtn: 'Confirm & Send Now',
      confirmEditBtn: 'Go Back & Change Photos',
      stopUploadBtn: 'Stop Sending & Change Photos',
      discardAllBtn: 'Clear Form',
      changePhotoBtn: 'Change',
      uploadStoppedNotice: 'Sending was paused before completion. You can change your photos or send again when ready.',
      confirmPhotosCountTail: 'original photo(s) attached',
      uploadingBatchLead: 'Uploading photo',
      uploadingBatchOf: 'of',
      dropzoneTitle: 'Tap to Choose or Drag & Drop Photos',
      dropzoneHint: 'Camera photos work best. If using Google Photos or OneDrive cloud items, download a local copy first if prompted.',
      dropzoneAddMore: 'Add more photos',
    },
    guestbook: {
      mySentEyebrow: 'Saved on This Device',
      mySentTitle: 'Your Sent Wishes & Photos',
      mySentSubtitle: "Only visible to you on this phone so guests' personal photos stay private.",
      ofWord: 'of',
      guestbookEyebrow: 'Love & Blessings',
      guestbookTitle: 'Wedding Wishes Guestbook',
      guestbookSubtitleEmpty: 'Warm words and blessings shared by family and friends.',
      guestbookSubtitleCountTail: 'warm blessing(s) shared by family and friends.',
      loading: 'Loading wedding wishes…',
      empty: 'Be the first to leave a wedding wish above!',
      photoFallback: 'Celebrated with heartfelt photo memories',
      playWishes: 'Play Wishes',
      pauseWishes: 'Pause Wishes',
      prev: '← Prev',
      next: 'Next →',
      onePhoto: '1 original photo shared',
      manyPhotosTail: 'original photos shared',
      justNow: 'Just now',
      seeMore: 'See more…',
      seeLess: 'Show less',
      attendanceYesBadge: 'Attending in Person',
      attendanceAfarBadge: 'Celebrating from Afar',
    },
    footer: {
      sub: 'Crafted for our celebration · Original photos archived safely',
    },
  },
  am: {
    nav: {
      invitation: 'ጥሪ',
      rsvp: 'መገኘት',
      schedule: 'መርሐግብር',
      gallery: 'ፎቶዎች',
      guestbook: 'ምኞቶች',
      sendWishes: 'ምኞት ይላኩ',
    },
    theme: {
      switchToDark: 'ወደ ጨለማ ገጽታ ቀይር',
      switchToLight: 'ወደ ብርሃን ገጽታ ቀይር',
      darkLabel: 'ጨለማ',
      lightLabel: 'ብርሃን',
    },
    music: {
      labelOn: 'ሙዚቃ',
      labelOff: 'ድምፅ ጠፍቷል',
      muteAria: 'የሰርጉን ሙዚቃ አቁም',
      unmuteAria: 'የሰርጉን ሙዚቃ አጫውት',
    },
    intro: {
      postLabel: 'Miki weds Jerry',
      tapFlapHint: 'ፖስታውን ለመክፈት የላይኛውን ጫፍ ይንኩ',
      flapAriaLabel: 'የMiki weds Jerry የሰርግ ፖስታ ክፈት',
      amharicQr: 'የደስታችን ተካፋይ ለመሆን ስለተገኙ ደስ ብሎናል',
      amharicDefault: 'በዚህ ልዩ ቀን ከእኛ ጋር ስለተገኛችሁ እናመሰግናለን',
      welcomeQr: 'ወደ ሰርጋችን በሰላም መጡ',
      saveTheDate: 'የሰርግ ጥሪ እና ቀጠሮ',
      slidePrompt: 'ለመክፈት ያንሸራትቱ →',
      opening: 'ጥሪው እየተከፈተ ነው…',
      skipIntro: 'መግቢያውን እለፍ',
    },
    invitation: {
      qrPill: 'በQR ኮድ የገቡ እንግዳ · እንኳን ደህና መጡ',
      amharicBlessing: 'ከእኛ ጋር ስለተገኛችሁ እናመሰግናለን።',
      eyebrow: 'በዚህ የደስታ ቀናችን ከእኛ ጋር በመሆናችሁ ደስ ብሎናል።',
      verse:
        'ከእግዚአብሔር ጋር አዲሱን የጋራ ሕይወት ምዕራፋቸውን ሲጀምሩ በፍቅራቸው፣ በደስታቸው እና በማይረሱ ትዝታዎች አብረዋቸው እንዲካፈሉ በደስታ ይጋብዙዎታል።',
      dateTimeLabel: 'ቀን እና ሰዓት',
      venueLabel: 'ቦታ',
      dressCodeLabel: 'የአለባበስ ሥርዓት',
      days: 'ቀናት',
      hours: 'ሰዓታት',
      minutes: 'ደቂቃዎች',
      seconds: 'ሰከንዶች',
      addToCalendar: 'ወደ ካሌንደር ጨምር',
      openMap: 'የቦታውን ካርታ ክፈት',
      sharePhotosWishes: 'ፎቶ እና ምኞት ያጋሩ',
      liveTodayBanner: 'ዛሬ አብረን በደስታ እያከበርን ነው · ፎቶዎችዎን ከታች ያጋሩ!',
    },
    rsvp: {
      eyebrow: 'የመገኘት ማረጋገጫ',
      title: 'በደስታችን ይካፈላሉ?',
      subtitle: 'መገኘትዎን ቀድመው ቢያሳውቁን አቀባበላችንን በደስታ እናዘጋጃለን።',
      nameLabel: 'ስምዎ / የቤተሰብ ስም',
      namePlaceholder: 'ለምሳሌ፡ ሳሌም እና ቤተሰቧ',
      passcodeLabel: 'የዝግጅቱ ሚስጥር ቁጥር',
      passcodeHint: 'በጥሪው QR ኮድ ስር የተጻፈውን ቁጥር ያስገቡ።',
      attendanceLabel: 'የመገኘት ሁኔታ',
      attendingYes: 'በአካል እገኛለሁ',
      attendingAfar: 'ከሩቅ በምርቃት እሳተፋለሁ',
      partySizeLabel: 'የሚመጡት ሰዎች ብዛት',
      submitIdle: 'መገኘቴን አረጋግጥ',
      submitBusy: 'በማረጋገጥ ላይ…',
      savedTitle: 'የመገኘት ማረጋገጫዎ ቀድሞ ተመዝግቧል',
      savedBadge: 'ተረጋግጧል · አንድ ምዝገባ ብቻ ተይዟል',
      savedUniqueNote:
        'ተደጋጋሚ ምዝገባ እንዳይኖር በእያንዳንዱ እንግዳ ወይም ቤተሰብ ስም አንድ ማረጋገጫ ብቻ ይያዛል።',
      savedDuplicateMergedNote:
        'በዚህ ስም ቀድሞ የተመዘገበው ማረጋገጫ ተገኝቶ ያለ ድጋሚ ምዝገባ ታድሷል።',
      savedYesTail: 'በአካል ለመገኘት አረጋግጠዋል',
      savedAfarTail: 'ከሩቅ ሆነው ደስታችንን ይጋራሉ',
      guestWord: 'ሰው',
      guestsWord: 'ሰዎች',
      updateBtn: 'መልሱን ቀይር',
      cancelEditBtn: 'የተመዘገበውን መልስ አቆይ',
      errEnterName: 'እባክዎ ከማረጋገጥዎ በፊት ስምዎን ያስገቡ።',
      errChooseStatus: 'እባክዎ በአካል እንደሚገኙ ወይም ከሩቅ እንደሚሳተፉ ይምረጡ።',
    },
    schedule: {
      eyebrow: 'የበዓሉ ዝርዝር',
      title: 'የሰርጉ ቀን መርሐግብር',
      steps: [
        {
          time: '08:30 AM',
          title: 'የእንግዶች አቀባበል',
          description: 'በአትክልት ስፍራው መስተንግዶ እና የእንግዶች መግቢያ።',
        },
        {
          time: '12:30 PM',
          title: 'የጋብቻ ሥነ-ሥርዓት',
          description: 'ከቤተሰብ እና ከወዳጅ ዘመድ ፊት የቃል ኪዳን ሥነ-ሥርዓት።',
        },
        {
          time: '03:00 PM',
          title: 'የፎቶ ግብዣ እና መስተንግዶ',
          description: 'የሙሽሮች እና የእንግዶች ውብ የፎቶ ጊዜ።',
        },
        {
          time: '04:00 PM',
          title: 'የምግብ ግብዣ እና መልካም ምኞቶች',
          description: 'የጋራ እራት፣ የምርቃት ንግግሮች እና የፍቅር መልእክቶች።',
        },
        {
          time: '08:00 PM',
          title: 'የመጀመሪያ ዳንስ እና የምሽት ደስታ',
          description: 'በደማቅ መብራቶች ሥር እስከ እኩለ ሌሊት ድረስ የደስታ ጭፈራ።',
        },
      ],
    },
    gallery: {
      eyebrow: 'የፍቅር ጉዟችን በምስል',
      title: 'የፎቶ አልበም እና ውብ ትዝታዎች',
      subtitle: 'ፎቶዎቹን አንድ በአንድ ይመልከቱ ወይም ለማስፋት ምስሉን ይንኩ።',
      allTab: 'ሁሉም የሙሽሮች ፎቶዎች',
      photoshootTab: 'የፎቶ ቀረጻ',
      memoriesTab: 'ውብ ትዝታዎች',
      tapToEnlarge: 'ለማስፋት ይንኩ',
      prev: '← ቀዳሚ',
      next: 'ቀጣይ →',
      playSlideshow: 'በራሱ ይቀጥል',
      pauseSlideshow: 'አቁም',
      close: 'ዝጋ',
      prevPhoto: '← ቀዳሚ',
      nextPhoto: 'ቀጣይ →',
      downloadPhoto: 'አውርድ',
    },
    wishForm: {
      eyebrow: 'የምኞት መጽሐፍ እና ዋና ፎቶዎች',
      title: 'ምኞትዎን እና ፎቶዎችዎን ይላኩ',
      subtitle: 'ፎቶዎችዎ በዋናው ጥራት ተቀምጠው በቀጥታ ለሙሽሮቹ ይደርሳሉ።',
      nameLabel: 'ስምዎ',
      namePlaceholder: 'ለምሳሌ፡ ሶፊያ እና ዳንኤል',
      passcodeLabel: 'የዝግጅቱ ሚስጥር ቁጥር',
      passcodeHint: 'በጠረጴዛው QR ኮድ ስር የተጻፈውን ቁጥር ያስገቡ።',
      wishLabel: 'መልካም ምኞትዎ',
      wishHintLead: 'ምርቃትዎን ወይም መልካም ምኞትዎን ያካፍሉ',
      wishPlaceholder: 'ዘላለማዊ ፍቅር፣ ሰላም እና ደስታን እንመኝላችኋለን…',
      photoLabel: 'ዋና ጥራት ያላቸውን ፎቶዎች ያያይዙ',
      photoHintMaxLead: 'እስከ',
      photoHintMaxTail: 'MB ለእያንዳንዱ · JPEG, PNG, WebP, HEIC',
      submitIdle: 'ምኞት እና ፎቶዎችን ላክ',
      submitBusy: 'ፎቶዎች በመላክ ላይ ናቸው…',
      successTitle: 'አብረውን ስላከበሩ እናመሰግናለን!',
      successLead: 'ምኞትዎ',
      successPhotoMiddle: 'ዋና ፎቶ(ዎች)',
      successTail: 'በሰላም ደርሰዋል።',
      sendAnother: 'ሌላ ምኞት ወይም ፎቶ ላክ',
      errEnterName: 'እባክዎ ከመላክዎ በፊት ስምዎን ያስገቡ።',
      errWriteOrAttach: 'እባክዎ መልካም ምኞት ይጻፉ ወይም ቢያንስ አንድ ፎቶ ያያይዙ።',
      confirmTitle: 'ከመላክዎ በፊት ያረጋግጡ',
      confirmSubtitle: 'ምኞትዎን እና ፎቶዎችዎን ይመልከቱ፤ አሁንም ፎቶ መቀየር ወይም መሰረዝ ይችላሉ።',
      confirmSendBtn: 'አረጋግጥ እና አሁን ላክ',
      confirmEditBtn: 'ተመለስ እና ፎቶ ቀይር',
      stopUploadBtn: 'መላኩን አቁም እና ፎቶ ቀይር',
      discardAllBtn: 'ሁሉንም አጥፋ',
      changePhotoBtn: 'ቀይር',
      uploadStoppedNotice: 'መላኩ ሳይጠናቀቅ ቆሟል። ፎቶዎችዎን መቀየር ወይም እንደገና መላክ ይችላሉ።',
      confirmPhotosCountTail: 'ዋና ፎቶ(ዎች) ተያይዘዋል',
      uploadingBatchLead: 'ፎቶ በመላክ ላይ',
      uploadingBatchOf: 'ከ',
      dropzoneTitle: 'ፎቶዎችን ለመምረጥ ይንኩ ወይም እዚህ ይጎትቱ',
      dropzoneHint: 'በስልክዎ የተቀመጡ ፎቶዎች በፍጥነት ይላካሉ። ከክላውድ (Google Photos) ከሆነ መጀመሪያ ወደ ስልክ ያውርዱ።',
      dropzoneAddMore: 'ተጨማሪ ፎቶዎች ጨምር',
    },
    guestbook: {
      mySentEyebrow: 'በዚህ ስልክ የተቀመጠ',
      mySentTitle: 'እርስዎ የላኳቸው ምኞቶች እና ፎቶዎች',
      mySentSubtitle: 'የሌሎች እንግዶች ፎቶዎች በግል እንዲጠበቁ ለእርስዎ ብቻ የሚታይ።',
      ofWord: 'ከ',
      guestbookEyebrow: 'ፍቅር እና ምርቃት',
      guestbookTitle: 'የእንግዶች ምኞት መጽሐፍ',
      guestbookSubtitleEmpty: 'በቤተሰብ እና በወዳጆች የተላኩ መልካም ምኞቶች።',
      guestbookSubtitleCountTail: 'መልካም ምኞቶች ከቤተሰብ እና ከወዳጆች ተልከዋል።',
      loading: 'ምኞቶች በመጫን ላይ ናቸው…',
      empty: 'የመጀመሪያውን መልካም ምኞት ከላይ ይላኩ!',
      photoFallback: 'በውብ የፎቶ ትዝታዎች አብረውን አክብረዋል',
      playWishes: 'በራሱ ይቀጥል',
      pauseWishes: 'አቁም',
      prev: '← ቀዳሚ',
      next: 'ቀጣይ →',
      onePhoto: '1 ዋና ፎቶ ተጋርቷል',
      manyPhotosTail: 'ዋና ፎቶዎች ተጋርተዋል',
      justNow: 'አሁን',
      seeMore: 'ተጨማሪ አሳይ…',
      seeLess: 'አሳንስ',
      attendanceYesBadge: 'በአካል ይገኛሉ',
      attendanceAfarBadge: 'ከሩቅ ያከብራሉ',
    },
    footer: {
      sub: 'ለሰርጋችን በፍቅር የተዘጋጀ · ዋና ፎቶዎች በጥንቃቄ ይቀመጣሉ',
    },
  },
};
// #endregion
