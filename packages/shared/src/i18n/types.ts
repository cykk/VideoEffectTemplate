export const locales = [
    "en",
] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<DeepPartial<U>>
    : T[K] extends object
    ? DeepPartial<T[K]>
    : T[K];
};

export type RichTextSegment =
    | { type: "text"; value: string }
    | { type: "code"; value: string }
    | { type: "link"; text: string; url: string };

export type RichText = RichTextSegment[];

export interface FeatureItem {
    title: string;
    description: string;
    supportingText?: string;
}

export interface FAQItem {
    question: string;
    answer: string;
}

export type SeoBlock =
    | { type: "title"; text: string }
    | { type: "paragraph"; text: string }
    | { type: "faq"; items: FAQItem[] };

export interface AuthFormDictionary {
    title?: string;
    description?: string;
    withGoogle: string;
    orDivider: string;
    emailPlaceholder: string;
    emailAddressLabel: string;
    sendMagicLink: string;
    messages: {
        emptyEmail: string;
        responseError: string;
        requestError: string;
        success: {
            title: string;
            description: string;
        };
    };
    code: {
        title: string;
        description: string;
        descriptionPlain: string;
        inputPlaceholder: string;
        continueButton: string;
        inputLabel: string;
        verifying: string;
        resend: string;
        resendIn: string;
        spamHint: string;
        changeEmail: string;
        didntGetIt: string;
        change: string;
        errors: {
            invalid: string;
            expired: string;
            tooManyAttempts: string;
            rateLimited: string;
            sendFailed: string;
        };
    };
}

export interface AuthPanelDictionary extends AuthFormDictionary {
    signin: {
        title: string;
        description: string;
    };
    signup: {
        title: string;
        description: string;
        descriptionPrefix: string;
        creditHighlight: string;
        descriptionSuffix: string;
        badgeSubtext: string;
        fallbackTitle: string;
        fallbackDescription: string;
        noCreditCardHint: string;
    };
    signedInAs: string;
    sessionLabel: string;
    signOut: string;
    backToHome: string;
    modeSwitch: {
        noAccount: string;
        signUp: string;
        hasAccount: string;
        logIn: string;
    };
    signupBenefits: string[];
    footer: RichText;
}

export interface HeaderDictionary {
    features: string;
    home: string;
    pricing: string;
    faq: string;
    blog: string;
    docs: string;
    tools: string;
    login: string;
    signup: string;
    workspace: string;
    languageSwitch: string;
    themeSwitch: string;
    lightTheme: string;
    darkTheme: string;
    systemTheme: string;
    userMenu: {
        profile: string;
        membership: string;
        myCreations: string;
        orders: string;
        billing: string;
        account: string;
        adminMenu: string;
        privacy: string;
        terms: string;
        support: string;
        signOut: string;
    };
    notificationCenter: {
        title: string;
        markAllRead: string;
        noNotifications: string;
        markRead: string;
    };
    anonymousCredits: {
        freeLabel: string;
        compactLabel: string;
        ariaLabel: string;
    };
}

export interface ToolItem {
    name: string;
    description: string;
}

export interface ToolCategory {
    title: string;
    items: {
        aiKissing?: ToolItem;
        aiHugging?: ToolItem;
    };
}

export interface AuthModalDictionary extends AuthFormDictionary {
    signin: {
        title: string;
        description: string;
    };
    signup: {
        title: string;
        description: string;
        descriptionPrefix: string;
        creditHighlight: string;
        descriptionSuffix: string;
        badgeSubtext: string;
        noCreditCardHint: string;
        offerHighlight: string;
        offerSuffix: string;
        offerLine: string;
        fallbackTitle: string;
        fallbackDescription: string;
    };
    withGitHub: string;
    withEmail: string;
    modeSwitch: {
        noAccount: string;
        signUp: string;
        hasAccount: string;
        logIn: string;
    };
    benefits: {
        title: string;
        items: string[];
    };
}

export interface TaskCardDictionary {
    toast: {
        deleteSuccess: string;
        deleteError: string;
    };
}

export interface UpgradeModalDictionary {
    title: string;
    description: string;
    currentPlan: string;
    upgradeToPro: string;
    viewAllPlans: string;
    benefits: {
        title: string;
        items: string[];
    };
    features: {
        free: string;
        premium: string;
    };
}

export interface PaymentCreditsSuccessDictionary {
    card: {
        title: string;
        description: string;
    };
    actions: {
        closeAriaLabel: string;
    };
}

export interface ModelDisplayInfo {
    badge: string;
    description: string;
    details: string[];
}

export interface FeatureSection {
    id: string;
    title: string;
    description: string;
    cta: string;
    stats: string[];
}

export interface UsageStep {
    title: string;
    description: string;
}

export interface ToolsSidebarDictionary {
    home: string;
    workspace: string;
    myCreations: string;
    videoEffects: string;
    categories: {
        aiVideo: string;
        aiImage: string;
    };
    items: {
        raindance: string;
        imageToVideo: string;
        musicVideo: string;
        videoExtend: string;
        pricing: string;
    };
    expand: string;
    collapse: string;
}

export interface WorkspaceNavDictionary {
    home: string;
    myCreations: string;
    pricing: string;
    groups: {
        aiVideo: string;
    };
    children: {
        aiHeadSwap: string;
        aiBodySwap: string;
    };
    badges: {
        new: string;
        hot: string;
    };
    flyout: {
        close: string;
    };
    comingSoon: string;
}

export interface WorkspaceChromeHeaderDictionary {
    links: {
        featured: string;
        effects: string;
        pricing: string;
        products: string;
    };
    productsMenu: {
        raindance: string;
        imageToVideo: string;
        creations: string;
        pricing: string;
    };
    topUp: string;
    topUpPromo: string;
    language: string;
}

export interface WorkspaceHomeDictionary {
    hero: {
        title: string;
        subtitle: string;
    };
    tools: {
        raindance: {
            title: string;
            description: string;
        };
        imageToVideo: {
            title: string;
            description: string;
        };
    };
    explore: {
        title: string;
        description: string;
        empty: string;
    };
}

export interface WorkspaceCreationsDictionary {
    title: string;
    description: string;
    empty: string;
    emptyFavorites: string;
    loadError: string;
    retry: string;
    status: {
        running: string;
        succeeded: string;
        failed: string;
    };
    mediaFilter: { all: string; videos: string; images: string };
    favorites: string;
    selectedCount: string;
    select: string;
    cancel: string;
    delete: string;
    download: string;
    addToFavorites: string;
    removeFromFavorites: string;
    batchDeleted: string;
    batchFavoriteUpdated: string;
    batchDownloadStarted: string;
    loadingMore: string;
    endOfCreations: string;
    deleteConfirm: { title: string; description: string; confirm: string; cancel: string };
    deleteFailed: string;
    downloadFailed: string;
    favoriteFailed: string;
    imagePreviewAlt: string;
    createSimilarVideo: string;
    createSimilarImage: string;
    filters: {
        all: string;
        raindance: string;
        imageToVideo: string;
        musicVideo: string;
        videoExtend: string;
    };
    featureLabels: {
        raindance: string;
        imageToVideo: string;
        musicVideo: string;
        videoExtend: string;
        other: string;
    };
    actions: {
        download: string;
        openRaindance: string;
        openImageToVideo: string;
        openMusicVideo: string;
        openVideoExtend: string;
    };
}

export interface ImageToVideoTaskCardDictionary {
    brandName: string;
    toolName: string;
    elapsed: string;
    generating: string;
    failed: string;
    retry: string;
    reprompt: string;
    download: string;
    copyPrompt: string;
    copied: string;
    copyFailed: string;
    showMore: string;
    showLess: string;
    noPrompt: string;
    sourceAlt: string;
    previewAlt: string;
    openPlayer: string;
    modalTitle: string;
    modalClose: string;
    modalPrompt: string;
    modalModel: string;
    modalDuration: string;
    modalAspectRatio: string;
    modalResolution: string;
}
export interface ImageToVideoWorkspaceInterfaceDictionary {
    title: string;
    subtitle: string;
    labels: {
        model: string;
        modelVersion: string;
        prompt: string;
        image: string;
        duration: string;
        aspectRatio: string;
    };
    model: {
        placeholder: string;
        descriptions: {
            families: Record<string, string>;
            versions: Record<string, string>;
        };
    };
    prompt: {
        placeholder: string;
    };
    upload: {
        clickUpload: string;
        dragDrop: string;
        crop: string;
        zoom: string;
        remove: string;
        previewAlt: string;
        lightboxTitle: string;
        closeLightbox: string;
    };
    aspectRatio: {
        showAll: string;
        showLess: string;
        mismatchWarning: string;
    };
    creditInfo: {
        cost: string;
        credits: string;
    };
    generate: {
        idle: string;
        generating: string;
    };
    tasksPanel: {
        title: string;
        active: string;
        history: string;
        demoEmpty: string;
        emptyHistory: string;
        signInHint: string;
        record: string;
        myCreations: string;
        viewAll: string;
        loadingMore: string;
        card: ImageToVideoTaskCardDictionary;
    };
}

export interface RaindanceWorkspaceInterfaceDictionary {
    title: string;
    subtitle: string;
    labels: {
        photos: string;
    };
    upload: {
        first: string;
        second: string;
        dragDrop: string;
        clickUpload: string;
    };
    creditInfo: {
        cost: string;
        credits: string;
    };
    generate: {
        idle: string;
        generating: string;
    };
    tasksPanel: {
        title: string;
        active: string;
        history: string;
        demoEmpty: string;
        emptyHistory: string;
        signInHint: string;
    };
}

export interface ToolsMenuDictionary {
    home: {
        displayName: string;
        fullName: string;
    };
    categories: {
        aiVideo: {
            displayName: string;
            fullName: string;
        };
        aiImage: {
            displayName: string;
            fullName: string;
        };
    };
    items: Record<string, never>;
}

export interface ImageCropModalDictionary {
    title: string;
    aspectRatio: string;
    reset: string;
    cancel: string;
    confirm: string;
    close: string;
    preparing: string;
    loadingRatios: string;
    original: string;
    originalSuffix: string;
    zoomIn: string;
    zoomOut: string;
    zoomLevel: string;
    previewAlt: string;
    ratioAria: string;
}

export interface ToolsDictionary {
    sidebar: ToolsSidebarDictionary;
    workspace: {
        home: WorkspaceHomeDictionary;
        creations: WorkspaceCreationsDictionary;
        studio: WorkspaceStudioDictionary;
        nav: WorkspaceNavDictionary;
        chrome: {
            header: WorkspaceChromeHeaderDictionary;
        };
    };
    raindance: {
        interface: RaindanceWorkspaceInterfaceDictionary;
    };
    imageToVideo: {
        interface: ImageToVideoWorkspaceInterfaceDictionary;
    };
    menu: ToolsMenuDictionary;
    categories: {
        aiVideos: ToolCategory;
        aiImages: ToolCategory;
        aiEffects: ToolCategory;
    };
    common: {
        upload: string;
        generate: string;
        download: string;
        processing: string;
        examples: string;
        howItWorks: string;
        features: string;
        faq: string;
        relatedTools: string;
    };
    authModal: AuthModalDictionary;
    payment: {
        creditsSuccess: PaymentCreditsSuccessDictionary;
    };
    imageCropModal: ImageCropModalDictionary;
    taskCard: TaskCardDictionary;
    upgradeModal: UpgradeModalDictionary;
}

export interface WorkspaceStudioDictionary {
    tabs: { templates: string; myTasks: string; myCreations: string };
    templates: {
        empty: string;
        videoAlt: string;
        demoSegment: { original: string; extended: string; extendedCaption: string };
    };
    tasks: {
        title: string;
        empty: string;
        signIn: string;
        loadError: string;
        retry: string;
        loading: string;
        loadingMore: string;
        loadMore: string;
        download: string;
        featureFilter: string;
        statusFilter: string;
        allFeatures: string;
        allStatuses: string;
        processing: string;
        completed: string;
        failed: string;
        otherFeature: string;
        media: {
            imagePreviewAlt: string;
            imagePreviewTitle: string;
            imageModalTitle: string;
            sourceVideoTitle: string;
        };
    };
    features: {
        raindance: string;
        imageToVideo: string;
        musicVideo: string;
        videoExtend: string;
    };
    statuses: {
        validating: string;
        submitting: string;
        processing: string;
        processingOutput: string;
        assembling: string;
        succeeded: string;
        failed: string;
        canceled: string;
        unknown: string;
    };
}

export interface FooterDictionary {
    description: string;
    tools: string;
    product: string;
    pricing: string;
    blog: string;
    membership: string;
    account: string;
    login: string;
    signup: string;
    company: string;
    privacyPolicy: string;
    termsOfService: string;
    links: string;
    support: {
        label: string;
        email: string;
    };
    contact: string;
    cookies: string;
    copyright: string;
    madeWithLove: string;
}

export interface ComponentLayoutBrandIdentityDictionary {
    primary_name: string;
    support_label: string;
    home_aria_label: string;
}

export interface ComponentLayoutHeaderDictionary {
    actions: {
        toggle_menu: string;
    };
    mobile: {
        signup_button: string;
    };
    brand: {
        identity: ComponentLayoutBrandIdentityDictionary;
    };
}

export interface ComponentLayoutFooterDictionary {
    brand_name: string;
    brand: {
        identity: ComponentLayoutBrandIdentityDictionary;
        discovery: {
            site_hint: string;
        };
    };
}

export interface ComponentLayoutDictionary {
    header: ComponentLayoutHeaderDictionary;
    footer: ComponentLayoutFooterDictionary;
}

export interface ComponentMembershipSidebarDictionary {
    header: {
        title: string;
    };
    mobile: {
        title: string;
    };
    actions: {
        open_menu: string;
        close_menu: string;
        back_to_workspace: string;
    };
    navigation: {
        settings_title: string;
    };
}

export interface ComponentMembershipDictionary {
    sidebar: ComponentMembershipSidebarDictionary;
}

export interface ComponentPricingDictionary {
    header: {
        title: string;
        subtitle: string;
        yearlyDiscount: string;
    };
    card: {
        popular: string;
        getStarted: string;
        buyNow: string;
        contactSales: string;
        included: string;
        limitations: string;
        save: string;
        processing: string;
    };
    billingToggle: {
        discount: string;
    };
    billingCycles: {
        oneTime: {
            label: string;
            description: string;
        };
        monthly: {
            label: string;
            description: string;
        };
        yearly: {
            label: string;
            description: string;
        };
    };
    currentPlanBanner: {
        planActive: string;
        renewsOn: string;
        yearly: string;
        monthly: string;
        creditsPerMonth: string;
        currentPlanBadge: string;
        currentActiveButton: string;
        updatePlan: string;
        switchToYearly: string;
        switchToMonthly: string;
    };
    subscriptionManagement: {
        resumeSubscription: string;
        gotIt: string;
    };
}

export interface ComponentDictionary {
    layout: ComponentLayoutDictionary;
    membership: ComponentMembershipDictionary;
    pricing: ComponentPricingDictionary;
}

export interface PageDictionary {
    title: string;
    subtitle: string;
    description: string;
    development?: {
        inActiveDevelopment: string;
        comingSoon: string;
        underDevelopment: string;
    };
}

export interface TeamMember {
    name: string;
    role: string;
    description: string;
    avatar: string;
}

export interface CompanyValue {
    icon: string;
    title: string;
    description: string;
}


export interface QuickStartStep {
    step: string;
    title: string;
    description: string;
    code: string;
}

export interface DocSectionLink {
    name: string;
    href: string;
}

export interface DocSection {
    title: string;
    description: string;
    icon: string;
    links: DocSectionLink[];
}

export interface DocsPageDictionary extends PageDictionary {
    quickStart: {
        title: string;
        subtitle: string;
        steps: QuickStartStep[];
    };
    navigation: {
        title: string;
        subtitle: string;
        sections: DocSection[];
    };
    support: {
        title: string;
        subtitle: string;
        description: string;
        discordButton: string;
        faqButton: string;
    };
}

export interface PricingPlan {
    name: string;
    price: string;
    period: string;
    description: string;
    features: string[];
    limitations: string[];
    cta: string;
    popular: boolean;
}

export interface SubscriptionChangeModalDictionary {
    upgrade: {
        firstTime: {
            title: string;
            badge: string;
        };
        subsequent: {
            title: string;
            badge: string;
        };
        buttonText: string;
        loadingText: string;
    };
    downgrade: {
        title: string;
        buttonText: string;
        loadingText: string;
    };
    switchToYearly: {
        title: string;
        buttonText: string;
    };
    switchToMonthly: {
        title: string;
        buttonText: string;
        loadingText: string;
    };
    labels: {
        current: string;
        newPlan: string;
        credits: string;
        perMonth: string;
        perMonthFull: string;
        billedYearly: string;
        billedMonthly: string;
    };
    highlights: {
        totalDueToday: string;
        credits: string;
        creditsAdded: string;
        existingBalance: string;
        creditsReceived: string;
        effective: string;
        currentBenefits: string;
        charges: string;
        billingCycle: string;
        flexibility: string;
    };
    badges: {
        fullAmount: string;
        rollover: string;
        difference: string;
        prorated: string;
        firstMonth: string;
    };
    values: {
        calculating: string;
        save: string;
        savePercent: string;
        immediately: string;
        nextBillingCycle: string;
        activeUntil: string;
        noCharges: string;
        monthlyBilling: string;
        creditsRollover: string;
        creditsDifference: string;
        instantGrant: string;
        keepsCurrentCycle: string;
        daysRemaining: string;
        currentCycleContinues: string;
        yearlyBillingStarts: string;
        includesCredit: string;
        creditsPerMonth: string;
        totalPerYear: string;
        inTotal: string;
    };
    buttons: {
        cancel: string;
    };
}

export interface PremiumUpgradeModalDictionary {
    tabs: {
        subscription: string;
        creditPacks: string;
    };
    title: string;
    yearly: {
        badge: string;
        title: string;
        perMonth: string;
        perMonthSlash: string;
        strikethroughPrice: string;
        totalCredits: string;
        creditsPerMonth: string;
        notice: string;
    };
    monthly: {
        title: string;
        perMonth: string;
        perMonthSlash: string;
        strikethroughPrice: string;
        creditsPerMonth: string;
    };
    buttons: {
        manageSubscription: string;
        viewPlans: string;
    };
    creditPacks: {
        credits: string;
        perCredit: string;
        totalPrice: string;
        creditsLabel: string;
        pricePerCredit: string;
    };
}

export interface UpgradeSuccessModalDictionary {
    title: string;
    description: string;
    interval: {
        yearly: string;
        monthly: string;
    };
    creditBalance: {
        title: string;
        credits: string;
        remaining: string;
        new: string;
    };
    features: {
        priority: {
            title: string;
            description: string;
        };
        premium: {
            title: string;
            description: string;
        };
        quality: {
            title: string;
            description: string;
        };
    };
    cta: string;
    hint: string;
}

export interface CreditPackagesListDictionary {
    title: string;
    description: string;
    memberBenefits: {
        yearlySubscriber: {
            title: string;
            description: string;
        };
        monthlySubscriber: {
            title: string;
            description: string;
        };
        freeUser: {
            title: string;
            description: string;
        };
    };
    features: {
        neverExpire: {
            title: string;
            description: string;
        };
        securePayment: {
            title: string;
            description: string;
        };
        instantDelivery: {
            title: string;
            description: string;
        };
    };
    betterValue: {
        title: string;
        description: string;
        lite: string;
        pro: string;
        planTemplate: string;
        creditsPerMonth: string;
        perMonth: string;
        off: string;
    };
}

export interface PricingWithTabsDictionary {
    subscriptionFeatures: {
        recurringCredits: string;
        cancelAnytime: string;
        prioritySupport: string;
    };
    separator: string;
    creditPacks: {
        badge: string;
        title: string;
        description: string;
        viewMore: string;
    };
    subscriptionPromo: {
        title: string;
        description: string;
        cta: string;
    };
}

export interface PricingWithSliderDictionary {
    yearlyPlan: {
        badge: string;
        title: string;
        perMonth: string;
        creditsPerMonth: string;
        creditsPerMonthShort: string;
        totalPerYear: string;
    };
    monthlyPlan: {
        title: string;
        perMonth: string;
        creditsPerMonth: string;
        creditsPerMonthShort: string;
    };
    buttons: {
        buyNow: string;
        manageSubscription: string;
        currentActive: string;
        upgradePlan: string;
        switchToYearly: string;
        switchToMonthly: string;
        processing: string;
    };
    status: {
        loading: string;
        planActive: string;
        subscriptionCanceled: string;
        accessEndsOn: string;
        creditsPerMonth: string;
        yearly: string;
        monthly: string;
        currentPlanBadge: string;
    };
    errors: {
        changePlanFailed: string;
    };
}

export interface CreditPackageCardDictionary {
    labels: {
        credits: string;
        memberPrice: string;
        off: string;
    };
    savings: {
        saveMoney: string;
        savePercent: string;
    };
    buttons: {
        purchaseNow: string;
    };
    benefits: {
        neverExpire: string;
    };
}

export interface PricingCalculatorDictionary {
    labels: {
        videosPerMonth: string;
        recommendedPlan: string;
        estimatedCost: string;
        perMonth: string;
    };
    hint: string;
}

export interface SimpleFaqDictionary {
    contact: {
        prefix: string;
        email: string;
    };
}

export interface PlanTypeToggleDictionary {
    subscriptionPlans: string;
    creditPacks: string;
}

export interface PricingCardDictionary {
    billedAnnually: string;
}

export interface FinalCtaDictionary {
    title: string;
    choosePlan: string;
}

export interface PricingTwoColumnDictionary {
    freePlan: {
        title: string;
        creditsLabel: string;
        description: string;
        currentPlan: string;
        cta: string;
        footerHint: string;
    };
    oneTimePayment: {
        title: string;
        description: string;
        closeAriaLabel: string;
        processing: string;
        buyNow: string;
        selectPackage: string;
        bestValueBadge: string;
        creditsLabel: string;
        perCredit: string;
    };
}

export interface PricingSubscriptionPlanCopy {
    name: string;
    description: string;
    cta: string;
    features: string[];
}

export interface PricingOneTimePlanCopy {
    name: string;
    description: string;
    cta: string;
    features: string[];
}

export interface PricingSubscriptionGridDictionary {
    billingToggle: {
        sectionLabel?: string;
        hint?: string;
        oneTime: string;
        monthly: string;
        annual: string;
        annualSaveBadge: string;
    };
    mostPopular: string;
    processing: string;
    status: {
        loading: string;
        unavailable: string;
        manageSubscription: string;
        upgrade: string;
        checkoutNotReady: string;
        checkoutConfigError: string;
        upgradeSuccess: string;
        upgradeFailed: string;
    };
    price: {
        perMonth: string;
        perYear: string;
        billedYearly: string;
        billedOneTimeYearly: string;
        noCreditCardRequired: string;
        oneTimeUnavailable: string;
    };
    oneTimePlans: {
        basic: PricingOneTimePlanCopy;
        pro: PricingOneTimePlanCopy;
        ultra: PricingOneTimePlanCopy;
    };
    plans: {
        free: PricingSubscriptionPlanCopy & {
            currentPlan: string;
        };
        basic: PricingSubscriptionPlanCopy;
        pro: PricingSubscriptionPlanCopy;
        ultra: PricingSubscriptionPlanCopy;
    };
}

export interface AppUpgradeDialogDictionary {
    title: string;
    closeAria: string;
    contextStrip: {
        creditsLabel: string;
        freePlan: string;
        paidPlan: string;
    };
    interval: {
        monthly: string;
        yearly: string;
    };
}

export interface PricingPageDictionary extends PageDictionary {
    plansSectionTitle: string;
    faqTitle: string;
    faqSubtitle: string;
    legalNote: {
        billing: string;
        /** 含 {terms} 与 {privacy} 占位符 */
        agreement: string;
        termsLabel: string;
        privacyLabel: string;
        supportLabel: string;
    };
    faqs: FAQItem[];
    subscriptionChangeModal: SubscriptionChangeModalDictionary;
    premiumUpgradeModal: PremiumUpgradeModalDictionary;
    upgradeSuccessModal: UpgradeSuccessModalDictionary;
    creditPackagesList: CreditPackagesListDictionary;
    pricingWithTabs: PricingWithTabsDictionary;
    pricingWithSlider: PricingWithSliderDictionary;
    creditPackageCard: CreditPackageCardDictionary;
    pricingCalculator: PricingCalculatorDictionary;
    simpleFaq: SimpleFaqDictionary;
    planTypeToggle: PlanTypeToggleDictionary;
    pricingCard: PricingCardDictionary;
    finalCta: FinalCtaDictionary;
    pricingTwoColumn: PricingTwoColumnDictionary;
    subscriptionGrid: PricingSubscriptionGridDictionary;
    appUpgradeDialog: AppUpgradeDialogDictionary;
}

export interface FeatureDetail {
    icon: string;
    title: string;
    description: string;
    highlights: string[];
}

export interface TechStackDetail {
    name: string;
    description: string;
}

export interface ComparisonItem {
    text: string;
}

export interface FeaturesPageDictionary extends PageDictionary {
    coreFeatures: {
        title: string;
        subtitle: string;
        features: FeatureDetail[];
    };
    techStack: {
        title: string;
        subtitle: string;
        technologies: TechStackDetail[];
    };
    comparison: {
        title: string;
        subtitle: string;
        traditional: {
            title: string;
            items: ComparisonItem[];
        };
        platform: {
            title: string;
            checkmark: string;
            items: ComparisonItem[];
        };
    };
    cta: {
        title: string;
        subtitle: string;
        primaryButton: string;
        secondaryButton: string;
    };
}

export interface IntegrationCategory {
    name: string;
    description: string;
    icon: string;
    integrations: IntegrationItem[];
}

export interface IntegrationItem {
    name: string;
    description: string;
    logo: string;
    status: "available" | "coming-soon" | "beta";
    features: string[];
    documentation?: string;
}

export interface IntegrationsPageDictionary extends PageDictionary {
    categories: IntegrationCategory[];
    popularIntegrations: {
        title: string;
        subtitle: string;
        items: IntegrationItem[];
    };
    gettingStarted: {
        title: string;
        subtitle: string;
        steps: QuickStartStep[];
    };
    cta: {
        title: string;
        subtitle: string;
        primaryButton: string;
        secondaryButton: string;
    };
}

export interface HelpCategory {
    title: string;
    description: string;
    icon: string;
    articles: HelpArticle[];
}

export interface HelpArticle {
    title: string;
    description: string;
    href: string;
    tags: string[];
}

export interface HelpPageDictionary extends PageDictionary {
    searchPlaceholder: string;
    popularArticles: {
        title: string;
        subtitle: string;
        articles: HelpArticle[];
    };
    categoriesTitle: string;
    categoriesSubtitle: string;
    categories: HelpCategory[];
    faq: {
        title: string;
        subtitle: string;
        faqs: FAQItem[];
    };
    contact: {
        title: string;
        subtitle: string;
        description: string;
        emailButton: string;
        discordButton: string;
    };
}

export interface ContactMethod {
    icon: string;
    title: string;
    description: string;
    action: string;
    href: string;
}

export interface ContactTeam {
    name: string;
    email: string;
    description: string;
}

export interface ResponseTime {
    time: string;
    title: string;
    description: string;
}

export interface SupportCategory {
    icon: string;
    title: string;
    description: string;
    examples: string[];
    emailSubject: string;
}

export interface ContactPageDictionary extends PageDictionary {
    contactMethods: ContactMethod[];
    team: ContactTeam[];
    responseTimes: ResponseTime[];
    contactMethodsTitle: string;
    contactMethodsSubtitle: string;
    teamTitle: string;
    teamSubtitle: string;
    responseTimeTitle: string;
    responseTimeSubtitle: string;
    responseTimeLabel: string;
    availabilityLabel: string;
    availabilityValue: string;
    supportSectionTitle: string;
    supportSectionSubtitle: string;
    supportCategories: SupportCategory[];
    ctaStrip: {
        title: string;
        description: string;
        buttonText: string;
    };
}

export interface ServiceInfo {
    name: string;
    description: string;
}

export interface StatusPageDictionary extends PageDictionary {
    overview: {
        title: string;
        subtitle: string;
        allSystemsOperational: string;
        lastUpdated: string;
    };
    services: {
        title: string;
        subtitle: string;
        api: ServiceInfo;
        auth: ServiceInfo;
        payments: ServiceInfo;
        database: ServiceInfo;
        cdn: ServiceInfo;
        monitoring: ServiceInfo;
        statusOperational: string;
        statusDegraded: string;
        statusOutage: string;
        uptime: string;
        lastIncident: string;
        none: string;
    };
    subscribe: {
        title: string;
        subtitle: string;
        emailSubscribe: string;
        rssSubscribe: string;
        description: string;
    };
}

export interface PrivacyInfoItem {
    title: string;
    whatWeCollect: string;
    purpose: string;
}

export interface LegalParagraphSection {
    title: string;
    paragraphs: string[];
}

export interface LegalBulletSection {
    title: string;
    paragraphs?: string[];
    items: string[];
}

export interface LegalContactSection {
    title: string;
    paragraphs: string[];
    items: string[];
}

export interface LegalDocumentSection {
    id: string;
    title: string;
    paragraphs?: string[];
    items?: string[];
}

export interface PrivacyCollectionSection {
    title: string;
    description: string;
    items: string[];
}

export interface PrivacyThirdPartyService {
    name: string;
    description: string;
}

export interface PrivacyPageDictionary extends PageDictionary {
    lastUpdated: string;
    legalSummary: LegalBulletSection;
    sections: LegalDocumentSection[];
    contactInformation: LegalContactSection;
}

export interface TermsPageDictionary extends PageDictionary {
    lastUpdated: string;
    legalSummary: LegalBulletSection;
    sections: LegalDocumentSection[];
    contactInformation: LegalContactSection;
}

export interface CookiesPageDictionary extends PageDictionary {
    lastUpdated: string;
    introduction: {
        title: string;
        content: string;
    };
    howWeUseCookies: {
        title: string;
        subtitle: string;
        essential: {
            title: string;
            description: string;
            examples: string[];
        };
        analytics: {
            title: string;
            description: string;
            examples: string[];
        };
        functional: {
            title: string;
            description: string;
            examples: string[];
        };
        marketing: {
            title: string;
            description: string;
            examples: string[];
        };
    };
    cookieTypes: {
        title: string;
        subtitle: string;
        sessionCookies: {
            title: string;
            description: string;
        };
        persistentCookies: {
            title: string;
            description: string;
        };
        firstPartyCookies: {
            title: string;
            description: string;
        };
        thirdPartyCookies: {
            title: string;
            description: string;
        };
    };
    manageCookies: {
        title: string;
        subtitle: string;
        description: string;
        browserSettings: {
            title: string;
            description: string;
            instructions: string[];
        };
        optOut: {
            title: string;
            description: string;
            links: string[];
        };
    };
    dataRetention: {
        title: string;
        content: string;
    };
    updates: {
        title: string;
        content: string;
    };
    contact: {
        title: string;
        content: string;
        email: string;
    };
    consent: {
        content: string;
    };
}

export interface ProfilePageDictionary extends PageDictionary {
    basicInfo: {
        title: string;
        description: string;
        emailLabel: string;
        registrationDate: string;
        unknown: string;
    };
    accountStatus: {
        title: string;
        description: string;
        emailVerification: string;
        accountStatus: string;
        loginMethod: string;
        verified: string;
        unverified: string;
        normal: string;
        oauth: string;
        emailLogin: string;
    };
    actions: {
        editProfile: string;
        changePassword: string;
    };
    noNameSet: string;
}

export interface OrderStatus {
    pending: string;
    paid: string;
    failed: string;
    cancelled: string;
    refunded: string;
}

export interface OrderCardDictionary {
    orderNumber: string;
    status: string;
    amount: string;
    product: string;
    createdAt: string;
    paidAt: string;
    actions: string;
    viewDetails: string;
    refreshStatus: string;
}

export interface OrdersListDictionary {
    title: string;
    subtitle: string;
    noOrders: string;
    loading: string;
    error: string;
    retry: string;
}

export interface OrdersFiltersDictionary {
    title: string;
    all: string;
    pending: string;
    paid: string;
    failed: string;
    cancelled: string;
    refunded: string;
}

export interface OrdersSearchDictionary {
    placeholder: string;
}

export interface OrdersPaginationDictionary {
    previous: string;
    next: string;
    showing: string;
    of: string;
    results: string;
}

export interface MembershipPlan {
    id: string;
    name: string;
    price: number;
    period: string;
    description: string;
    features: string[];
    current?: boolean;
}

export interface MembershipCurrentPlan {
    title: string;
    description: string;
    freeVersion: string;
    paidVersion: string;
}

export interface MembershipUsage {
    apiCalls: string;
    projectCount: string;
    supportLevel: string;
    remainingThisMonth: string;
    maxLimit: string;
    responseTime: string;
    priority: string;
    standard: string;
}

export interface MembershipUpgradePlan {
    title: string;
    currentPlan: string;
    freeUse: string;
    upgradePlan: string;
}

export interface MembershipBillingHistory {
    title: string;
    description: string;
    paymentDescription: string;
    pageDescription: string;
    noRecords: string;
    upgradeMessage: string;
    retry: string;
    loading: string;
    loadFailed: string;
    table: {
        date: string;
        description: string;
        amount: string;
        status: string;
        action: string;
        view: string;
    };
    status: {
        pending: string;
        paid: string;
        failed: string;
        cancelled: string;
        refunded: string;
    };
}

export interface MembershipSettingsPageDictionary {
    metadata: {
        title: string;
        description: string;
    };
    header: {
        title: string;
        description: string;
    };
    sections: {
        profile: {
            title: string;
            description: string;
        };
        billing: {
            title: string;
            description: string;
        };
        notifications: {
            title: string;
            description: string;
        };
        security: {
            title: string;
            description: string;
        };
    };
    dangerZone: {
        title: string;
        description: string;
        deleteAccount: string;
    };
}

export interface CancelSubscriptionModalDictionary {
    benefits: {
        title: string;
        description: string;
        periodEndFallback: string;
        items: {
            creditAllowance: {
                title: string;
                description: string;
            };
            premiumModels: {
                title: string;
                description: string;
            };
            commercialLicense: {
                title: string;
                description: string;
            };
        };
        buttons: {
            keep: string;
            continue: string;
        };
    };
    survey: {
        title: string;
        description: string;
        reasons: {
            tooExpensive: string;
            notUsing: string;
            missingFeatures: string;
            foundAlternative: string;
            other: string;
        };
        buttons: {
            back: string;
            continue: string;
        };
    };
    confirm: {
        title: string;
        description: string;
        question: string;
        buttons: {
            no: string;
            yes: string;
        };
    };
    success: {
        title: string;
        description: string;
        resumeHint: string;
        buttons: {
            gotIt: string;
            resume: string;
        };
    };
    errors: {
        cancelFailed: string;
        resumeFailed: string;
        unexpectedError: string;
        noActiveSubscription: string;
        noScheduledCancellation: string;
        providerCancellationFailed: string;
        resumeRequiresScheduledCancellation: string;
        resumeExpiredSubscription: string;
        productInfoNotFound: string;
        previewNotImplemented: string;
        unsupportedProvider: string;
        internalPreviewError: string;
        upgradeRejected: string;
    };
}

export interface MembershipPageComponentDictionary {
    header: {
        title: string;
        subtitle: string;
        manageCreditsTitle: string;
    };
    billingNav: {
        ariaLabel: string;
        subscription: string;
        credits: string;
        paymentHistory: string;
    };
    summary: {
        freePlan: string;
        nextBilling: string;
    };
    overviewCards: {
        credits: {
            label: string;
            expires: string;
            button: string;
        };
        plan: {
            label: string;
            button: string;
        };
        usage: {
            label: string;
            creditsUsed: string;
        };
    };
    tabs: {
        credits: string;
        plans: string;
        orders: string;
        usage: string;
    };
    creditsTab: {
        title: string;
        description: string;
        balance: {
            total: string;
            plan: string;
            pack: string;
            bonus: string;
        };
        history: {
            title: string;
            activitySubtitle: string;
            empty: string;
            hint: string;
            descriptions: {
                taskFailedRefunded: string;
                subscriptionCreditsExpired: string;
                subscriptionReactivated: string;
                subscriptionCreditsGranted: string;
                subscriptionRenewalCredits: string;
                subscriptionUpgradeYearlyBonus: string;
                subscriptionUpgradeMonthlyDrip: string;
                subscriptionUpgradeDelta: string;
            };
        };
        breakdown: {
            subscription: {
                label: string;
                source: string;
            };
            purchased: {
                label: string;
                source: string;
            };
            bonus: {
                label: string;
                source: string;
            };
        };
        recharge: {
            title: string;
            placeholder: string;
        };
    };
    plansTab: {
        title: string;
        placeholder: string;
    };
    ordersTab: {
        title: string;
        placeholder: string;
    };
    usageTab: {
        title: string;
        placeholder: string;
    };
}

export interface MembershipSubscriptionPageDictionary {
    emptyState: {
        title: string;
        description: string;
        cta: string;
    };
    status: {
        active: string;
        canceled: string;
    };
    cancelAlert: {
        title: string;
        description: string;
    };
    header: {
        title: string;
        description: string;
    };
    details: {
        nextBillingDate: string;
        accessExpiresOn: string;
        creditsPerPeriod: string;
        interval: {
            month: string;
            year: string;
        };
        billingInterval: {
            month: string;
            year: string;
        };
    };
    actions: {
        pauseHint: string;
        expiringHint: string;
        planChanges: {
            title: string;
            description: string;
            contactPrefix: string;
            contactLink: string;
        };
    };
}

export interface MembershipPageDictionary extends PageDictionary {
    page: MembershipPageComponentDictionary;
    settingsPage: MembershipSettingsPageDictionary;
    currentPlan: MembershipCurrentPlan;
    usage: MembershipUsage;
    upgradePlan: MembershipUpgradePlan;
    billingHistory: MembershipBillingHistory;
    subscriptionPage: MembershipSubscriptionPageDictionary;
    cancelSubscriptionModal: CancelSubscriptionModalDictionary;
    plans: MembershipPlan[];
}

export interface OrderDetailsDictionary {
    title: string;
    subtitle: string;
    orderInfo: {
        orderNumber: string;
        status: string;
        createdAt: string;
        paidAt: string;
        cancelledAt: string;
        amount: string;
        currency: string;
        paymentProvider: string;
        customerEmail: string;
    };
    productInfo: {
        title: string;
        productName: string;
        productType: string;
        productId: string;
    };
    paymentInfo: {
        title: string;
        provider: string;
        requestId: string;
        sessionId: string;
    };
    customerInfo: {
        title: string;
        email: string;
    };
    orderItems: {
        title: string;
        productName: string;
        description: string;
        unitPrice: string;
        quantity: string;
        totalPrice: string;
    };
    actions: {
        back: string;
        refreshStatus: string;
    };
    status: OrderStatus;
    loading: string;
    error: string;
    retry: string;
    notFound: string;
}

export interface OrdersPageDictionary extends PageDictionary {
    ordersList: OrdersListDictionary;
    orderCard: OrderCardDictionary;
    status: OrderStatus;
    filters: OrdersFiltersDictionary;
    search: OrdersSearchDictionary;
    refresh: string;
    pagination: OrdersPaginationDictionary;
    orderDetails: OrderDetailsDictionary;
}

export interface PaymentSuccessPageDictionary {
    title: string;
    subtitle: string;
    description: string;
    headings: {
        oneTime: string;
        subscription: string;
    };
    badges: {
        oneTime: string;
        subscription: string;
    };
    loading: {
        processing: string;
    };
    errors: {
        generic: string;
        network: string;
        paymentFailed: string;
    };
    order: {
        title: string;
        number: string;
        product: string;
        amount: string;
        paidAt: string;
        status: string;
        paidLabel: string;
    };
    paymentDetails: {
        title: string;
        requestId: string;
        checkoutId: string;
        orderId: string;
        customerId: string;
        productId: string;
    };
    actions: {
        goToDashboard: string;
        viewOrders: string;
        contactSupport: string;
        startUsingTools: string;
        viewMembership: string;
        viewInvoice: string;
        upgradePlan: string;
        startCreating: string;
    };
    features: {
        title: string;
        items: string[];
    };
    quickActionsTitle: string;
    subscription: {
        successTitle: string;
        welcomeTo: string;
        currentCredits: string;
        creditsPerMonth: string;
        creditsPerYear: string;
        nextBillingDate: string;
        nextBilling: string;
        redirectingIn: string;
        seconds: string;
        redirecting: string;
    };
    balance: {
        totalBalance: string;
        readyToCreate: string;
        amountPaid: string;
    };
    toast: {
        paymentSuccessTitle: string;
        creditsAdded: string;
    };
}

export interface PaymentFailedPageDictionary {
    title: string;
    subtitle: string;
    description: string;
    actions: {
        tryAgain: string;
        contactSupport: string;
        goBack: string;
    };
    troubleshooting: {
        title: string;
        items: string[];
    };
    nextStepsTitle: string;
}

export interface PaymentInvoiceDictionary {
    companySubtitle: string;
    title: string;
    invoiceNumber: string;
    date: string;
    status: string;
    paid: string;
    failed: string;
    billedTo: string;
    customerId: string;
    paymentMethod: string;
    servicePeriod: string;
    oneTimePurchase: string;
    description: string;
    amount: string;
    subtotal: string;
    tax: string;
    included: string;
    total: string;
    thankYou: string;
    supportText: string;
    generatedOn: string;
    downloadTitle: string;
    generationFailed: string;
    fileNamePrefix: string;
}

export interface PaymentPageDictionary {
    success: PaymentSuccessPageDictionary;
    failed: PaymentFailedPageDictionary;
    invoice: PaymentInvoiceDictionary;
}

export interface CheckoutResumePageDictionary extends PageDictionary {
    errorTitle: string;
    actions: {
        tryAgain: string;
        back: string;
    };
    errors: {
        missingContext: string;
        createCheckoutFailed: string;
    };
}

export interface BlogsPageDictionary extends PageDictionary {
    heading: string;
    readMore: string;
    postedOn: string;
    noBlogPosts: string;
    backToBlog: string;
    readingTime: string;
    relatedPosts: string;
    tagsLabel: string;
    cta: {
        title: string;
        description: string;
        button: string;
    };
    podcastContentCta: {
        title: string;
        description: string;
        button: string;
    };
}

export interface AdminBlogEditDictionary {
    title: string;
    subtitle: string;
    back: string;
    form: {
        language: string;
        languageOptions: {
            zh: string;
            en: string;
            ja: string;
        };
        title: string;
        slug: string;
        description: string;
        content: string;
        tags: string;
        status: string;
        visibility: string;
        featured: string;
        featuredDescription: string;
        generateSlug: string;
        slugHelper: string;
        titleHelper: string;
        descriptionHelper: string;
    };
    actions: {
        cancel: string;
        update: string;
        create: string;
    };
    status: {
        draft: string;
        published: string;
    };
    visibility: {
        public: string;
        private: string;
        subscribers: string;
    };
}

export interface AdminBlogsDictionary extends PageDictionary {
    list: {
        title: string;
        subtitle: string;
        noBlogs: string;
        createNew: string;
    };
    table: {
        title: string;
        author: string;
        status: string;
        visibility: string;
        featured: string;
        featuredCheck: string;
        createdAt: string;
        actions: string;
        edit: string;
        delete: string;
    };
    edit: AdminBlogEditDictionary;
}

export interface LinksPageDictionary extends PageDictionary {
    badgesHeading: string;
    badgesAriaLabel: string;
    partnerLinksHeading: string;
    partnerLinksAriaLabel: string;
    badgeItems: Record<
        string,
        {
            logoAlt: string;
            brandLabel: string;
            titleLabel: string;
        }
    >;
    partnerLinkItems: Record<
        string,
        {
            label: string;
            linkTitle: string;
        }
    >;
    notice: string;
}

export interface PagesDictionary {
    pricing: PricingPageDictionary;
    contact: ContactPageDictionary;
    status: StatusPageDictionary;
    privacy: PrivacyPageDictionary;
    terms: TermsPageDictionary;
    cookies: CookiesPageDictionary;
    login: PageDictionary;
    signup: PageDictionary;
    profile: ProfilePageDictionary;
    membership: MembershipPageDictionary;
    orders: OrdersPageDictionary;
    payment: PaymentPageDictionary;
    checkoutResume: CheckoutResumePageDictionary;
    blogs: BlogsPageDictionary;
    links: LinksPageDictionary;
    adminBlogs: AdminBlogsDictionary;
}

export interface MigrationFailedDictionary {
    title: string;
    description: string;
    expiryNotice: string;
    duration: string;
    suggestion: string;
}

export interface TasksDictionary {
    viewMoreInMyCreations: string;
    endOfCreations: string;
    loadingMore: string;
    batch: {
        addedToFavorites: string;
        removedFromFavorites: string;
        deletedSuccess: string;
        downloadStarted: string;
    };
    copyTaskId: string;
    copySuccess: string;
    copyError: string;
    copied: string;
    deleteTask: string;
    deleteSuccess: string;
    deleteError: string;
    delete: string;
    deleting: string;
    cancel: string;
    deletePendingTitle: string;
    deletePendingDesc: string;
    deleteCompletedTitle: string;
    deleteCompletedDesc: string;
    deleteFailedTitle: string;
    deleteFailedDesc: string;
    migrationFailed: MigrationFailedDictionary;
    taskCard: {
        brandName: string;
        elapsedTime: string;
        delete: string;
        reprompt: string;
        showMore: string;
        showLess: string;
    };
    navigation: {
        record: string;
        inspiration: string;
        all: string;
        videos: string;
        images: string;
        favorites: string;
        myCreations: string;
    };
    inspirationsGrid: {
        noInspirationsYet: string;
        checkBackLater: string;
        retry: string;
    };
    imageLightbox: {
        imagePreview: string;
        close: string;
    };
    playerModal: {
        title: string;
        publishFailed: string;
        originalImage: string;
        prompt: string;
        noPrompt: string;
        technicalSpecs: {
            title: string;
            model: string;
            duration: string;
            seed: string;
            audio: string;
            audioEnabled: string;
            audioDisabled: string;
            publicVisibility: string;
            publicVisibilityPrivate: string;         // 私有
            publicVisibilityPendingReview: string;   // 审核?
            publicVisibilityPublished: string;       // 已公开
            publicVisibilityRejected: string;        // 审核拒绝
            outputDimension: string;
            createdIn: string;
            defaultProject: string;
            auto: string;
            defaultSeed: string;
            defaultResolution: string;
            defaultDuration: string;
            defaultModel: string;
            unknown: string;
        };
        imagePreviewAlt: string;
        actions: {
            createSimilar: string;
            favorite: string;
            share: string;
            download: string;
            more: string;
            retryCreation: string;
            tryAgain: string;
        };
        generationFailed: string;
        sensitiveContentDetected: string;
        generating: string;
        migrationNotice: string;
        deleteDialog: {
            title: string;
            description: string;
            cancel: string;
            confirm: string;
            deleting: string;
        };
    };
    imagePlayerModal: {
        title: string;
        originalImage: string;
        prompt: string;
        noPrompt: string;
        technicalSpecs: {
            model: string;
            seed: string;
            outputDimension: string;
            unknown: string;
            publicVisibilityPrivate: string;
            publicVisibilityPendingReview: string;
            publicVisibilityPublished: string;
            publicVisibilityRejected: string;
        };
        actions: {
            createSimilar: string;
            favorite: string;
            share: string;
            download: string;
            more: string;
        };
    };
}


export interface ImageToVideoHomeDictionary {
    metadata: { title: string; description: string };
    generator: {
        slot: {
            add: string;
            replace: string;
            remove: string;
            preview: string;
            processing: string;
            uploading: string;
        };
        hint: { needImage: string; needPrompt: string; ready: string };
        cta: {
            generate: string;
            generateWithCredits: string;
            preparing: string;
            submitting: string;
            makeAnother: string;
            retry: string;
        };
        consent: { text: string; link: string };
        progress: { title: string; description: string; tip: string };
        result: {
            title: string;
            videoLabel: string;
            save: string;
            download: string;
            saving: string;
            iosHint: string;
            shareFailed: string;
        };
        failed: { title: string; description: string };
        unavailable: { title: string; description: string };
        errors: {
            fileType: string;
            decode: string;
            tooLarge: string;
            rateLimited: string;
            upload: string;
            invalid: string;
            credits: string;
            unavailable: string;
            generic: string;
            status: string;
            promptRequired: string;
        };
    };
    gates: RaindanceHomeDictionary["gates"];
}

export interface MarketingDictionary {
    saasHome: SaasHomeDictionary;
    raindanceHome: RaindanceHomeDictionary;
    imageToVideoHome: ImageToVideoHomeDictionary;
    musicVideoHome: MusicVideoHomeDictionary;
    videoExtendHome: VideoExtendHomeDictionary;
}

export interface VideoExtendHomeDictionary {
    metadata: { title: string; description: string; openGraph: { description: string } };
    title: string;
    description: string;
    upload: { label: string; hint: string; remove: string; previewAlt: string; invalid: string; tooLarge: string; tooLong: string; unavailable: string };
    model: {
        label: string;
        auto: string;
        bestFit: string;
        loading: string;
        descriptions: Record<string, string>;
    };
    duration: { label: string; option: string; value: string };
    resolution: { label: string };
    aspectRatio: { label: string };
    prompt: { label: string; placeholder: string; hint: string };
    advanced: {
        title: string;
        empty: string;
        publicVisibility: { label: string; info: string; upgradeAria: string };
    };
    creditInfo: { cost: string; credits: string };
    cta: { extend: string; uploading: string; uploadProgress: string; submitting: string; credits: string; cost: string; creditsLabel: string };
    status: { validating: string; generating: string; assembling: string; ready: string; failed: string };
    result: { title: string; download: string; again: string; videoAlt: string };
    errors: { auth: string; loginLink: string; credits: string; creditsLink: string; unavailable: string; network: string; generic: string; moderationDenied: string; draftUnavailable: string; tooManyActive: string };
    gates: {
        auth: { title: string; description: string };
        inApp: { title: string; description: string; copyLink: string; copied: string };
        credits: { title: string; description: string; balance: string; pack: string; packVideos: string; popular: string; pay: string; redirecting: string; confirming: string; pending: string };
    };
    landing: {
        startAnchorLabel: string;
        useCases: {
            title: string;
            description: string;
            items: Array<{ title: string; description: string; videoAlt: string }>;
            labels: { before: string; after: string };
        };
        keyFeatures: { title: string; description: string; items: Array<{ title: string; description: string; videoAlt: string }>; cta: string };
        howItWorks: { title: string; description: string; steps: Array<{ title: string; description: string }>; cta: string };
        promptExamples: {
            title: string;
            description: string;
            copy: string;
            copied: string;
            items: Array<{ title: string; prompt: string; description: string }>;
            formula: { label: string; text: string };
        };
        bestVideos: {
            title: string;
            description: string;
            works: { title: string; items: string[] };
            problems: { title: string; items: string[] };
            prep: { title: string; items: string[] };
            videoAlt: string;
        };
        settings: {
            title: string;
            description: string;
            table: {
                caption: string;
                featureHeader: string;
                columns: string[];
                rows: Array<{ label: string; values: string[] }>;
            };
            specs: Array<{ label: string; value: string }>;
            cta: string;
        };
        faq: { title: string; items: FAQItem[] };
        closing: { title: string; description: string; cta: string };
    };
}

export interface MusicVideoHomeDictionary {
    metadata: { title: string; description: string };
    title: string;
    description: string;
    upload: { label: string; hint: string; size: string; remove: string; reused: string; fileTypes: string; tooLarge: string; tooLong: string; invalid: string; unavailable: string };
    prompt: { label: string; placeholder: string; hint: string };
    style: { label: string; options: { cinematic: string; abstract: string; performance: string; animated: string } };
    aspectRatio: { label: string; options: { portrait: string; landscape: string; square: string } };
    cta: { generate: string; credits: string; uploading: string; submitting: string; starting: string };
    status: { analyzing: string; generating: string; preparing: string; succeeded: string; failed: string };
    result: { title: string; download: string; regenerate: string; videoAlt: string };
    errors: { auth: string; loginLink: string; credits: string; creditsLink: string; unavailable: string; network: string; generic: string };
}

export interface RaindanceHomeDictionary {
    metadata: { title: string; description: string };
    hero: { title: string; subtitle: string; microcopy: string };
    generator: {
        slots: {
            first: string;
            second: string;
            add: string;
            replace: string;
            remove: string;
            preview: string;
            processing: string;
            uploading: string;
        };
        hint: { needBoth: string; needOne: string; ready: string };
        cta: {
            generate: string;
            generateWithCredits: string;
            preparing: string;
            submitting: string;
            makeAnother: string;
            retry: string;
        };
        consent: { text: string; link: string };
        progress: { title: string; description: string; tip: string };
        result: {
            title: string;
            videoLabel: string;
            save: string;
            download: string;
            saving: string;
            iosHint: string;
            shareFailed: string;
        };
        failed: { title: string; description: string };
        unavailable: { title: string; description: string };
        errors: {
            fileType: string;
            decode: string;
            tooLarge: string;
            rateLimited: string;
            upload: string;
            invalid: string;
            credits: string;
            unavailable: string;
            generic: string;
            status: string;
        };
    };
    gates: {
        auth: { title: string; description: string };
        inApp: { title: string; description: string; copyLink: string; copied: string };
        credits: {
            title: string;
            description: string;
            balance: string;
            pack: string;
            packVideos: string;
            popular: string;
            pay: string;
            redirecting: string;
            confirming: string;
            pending: string;
        };
    };
    showcase: { title: string; description: string; items: Array<{ alt: string }> };
    steps: { title: string; items: Array<{ title: string; description: string }> };
    tips: { title: string; items: string[] };
    pricing: {
        title: string;
        description: string;
        pack: string;
        packVideos: string;
        popular: string;
        cta: string;
    };
    faq: { title: string; items: FAQItem[] };
    closing: { title: string; description: string; cta: string };
}

export interface SaasHomeDictionary {
    page: {
        metadata: {
            title: string;
            description: string;
        };
        hero: {
            eyebrow: string;
            title: string;
            description: string;
            primaryCta: string;
            secondaryCta: string;
            previewLabel: string;
            previewTitle: string;
            previewDescription: string;
            previewItems: string[];
        };
        capabilities: {
            eyebrow: string;
            title: string;
            description: string;
            items: FeatureItem[];
        };
        closing: {
            title: string;
            description: string;
            cta: string;
        };
    };
}

export interface AuthDictionary {
    emailAddressLabel: string;
    welcomeBack: string;
}

export interface CreationCardDictionary {
    processing: string;
    delete: string;
}

export interface MyCreationsPageDictionary {
    title: string;
    favorites: string;
    select: string;
    itemsSelected: string;
    delete: string;
    download: string;
    addToFavorites: string;
    cancel: string;
}

export interface WorkspaceDictionary {
    creationCard: CreationCardDictionary;
    myCreationsPage: MyCreationsPageDictionary;
}

export interface AppEmailCommonHeaderDictionary {
    logo: string;
    subheader: string;
}

export interface AppEmailCommonFooterDictionary {
    rightsReserved: string;
    termsOfService: string;
    privacyPolicy: string;
    helpPrefix: string;
    contactSupport: string;
}

export interface AppEmailCommonDictionary {
    header: AppEmailCommonHeaderDictionary;
    footer: AppEmailCommonFooterDictionary;
}

export interface AppEmailOtpCodeDictionary {
    subject: string;
    preview: string;
    title: string;
    requestPrefix: string;
    requestSuffix: string;
    expiryPrefix: string;
    expiryDuration: string;
    expirySuffix: string;
    ignoreNotice: string;
    senderName: string;
}

export interface AppEmailDictionary {
    common: AppEmailCommonDictionary;
    otpCode: AppEmailOtpCodeDictionary;
}

export interface ErrorPagesDictionary {
    notFound: {
        title: string;
        heading: string;
        description: string;
        backHome: string;
        tryTools: string;
    };
    error: {
        title: string;
        heading: string;
        description: string;
        retry: string;
        backHome: string;
    };
}

export interface AppNamespaceDictionary {
    runtime: { task: { status: { providerName: string } } };
    auth: {
        oauth: { start: { error: { missingCallback: string; invalidCallback: string; notConfigured: string; startFailed: string; invalidResponse: string } } };
    };
    settings: {
        billing: {
            actions: { recharge: string; upgradePlan: string; cancelPlan: string };
            changeErrors: {
                noActiveSubscription: string; invalidSubscriptionPlan: string; currentPlanNotFound: string;
                productInfoNotFound: string; upgradeRequiresHigherTier: string; downgradeRequiresLowerTier: string;
                planUnavailable: string; onlyCreemSupported: string; previewNotImplemented: string;
                unsupportedProvider: string; internalPreviewError: string; upgradeRejected: string;
                downgradeFailed: string; unknown: string;
            };
        };
    };
    legal: {
        pending: {
            privacy: { title: string; description: string };
            terms: { title: string; description: string };
        };
    };
    events: { stream: { error: { server: string } } };
    billing: {
        catalog: {
            plan: { name: string; description: string };
            pack: { name: string; description: string };
            feature: { monthlyCredits: string };
            period: { monthly: string; yearly: string };
        };
    };
    account: {
        credits: {
            badge: { label: string };
            detail: { title: string; subscription: string; purchased: string; bonus: string };
            action: { manage: string };
        };
    };
    ai: {
        jobs: {
            page: { title: string; description: string; prompt: string; empty: string; disabled: string; loading: string; loadError: string; credits: string };
            action: { submit: string; download: string; retry: string };
            status: { reserved: string; starting: string; processing: string; succeeded: string; failed: string; unknown: string };
            error: { unavailable: string; invalid: string; credits: string; pending: string; moderationDenied: string; moderationReview: string; moderationUnavailable: string };
        };
    };
    payments: {
        history: { label: { receipt: string; charged: string; tax: string; refunded: string; unconfirmed: string } };
        checkout: { error: { unavailable: string; provider: string; existingSubscription: string; providerMismatch: string } };
        subscription: { plan: { tier4_monthly: string; tier4_yearly: string; tier5_monthly: string; tier5_yearly: string; tier6_monthly: string; tier6_yearly: string }; error: { resume: string; plan: string; change: string }; action: { portal: string; confirm: string; change: string; cancelChange: string; cancelWarning: string } };
        status: { message: { pending: string; review: string; failed: string; confirmed: string; scheduled: string } };
    };
    email: AppEmailDictionary;
}

export interface AdminDictionary {
    sidebar: {
        title: string;
        subtitle: string;
        copyright: string;
        nav: {
            overview: {
                label: string;
            };
            users: {
                label: string;
            };
            orders: {
                label: string;
            };
            subscriptions: {
                label: string;
            };
            contactMessages: {
                label: string;
            };
            system: {
                label: string;
            };
        };
    };
    header: {
        profile: string;
        logout: string;
        viewSite: string;
    };
    videoEffects: {
        nav: {
            item: {
                label: string;
            };
        };
        page: {
            header: {
                title: string;
                subtitle: string;
            };
            tab: {
                group: string;
                template: string;
            };
        };
        action: {
            group: {
                create: string;
                update: string;
                delete: string;
            };
            template: {
                create: string;
                update: string;
                delete: string;
            };
            form: {
                save: string;
                cancel: string;
            };
            bulk: {
                status: string;
                apply: string;
            };
            upload: {
                video: string;
                image: string;
            };
        };
        field: {
            group: {
                slug: string;
                nameKey: string;
                displayTitle: string;
                displayDescription: string;
                description: string;
                sortOrder: string;
                status: string;
                type: string;
            };
            template: {
                slug: string;
                groupId: string;
                nameKey: string;
                displayName: string;
                displayDescription: string;
                modelName: string;
                modelVersion: string;
                generationType: string;
                effectType: string;
                prompt: string;
                negativePrompt: string;
                templateParams: string;
                creditsOverride: string;
                inputImageCount: string;
                duration: string;
                resolution: string;
                sortOrder: string;
                status: string;
                templateVideoUrl: string;
                thumbnailUrl: string;
                seoTitle: string;
                seoDescription: string;
                seoBlocks: string;
                seoTitleKey: string;
                seoDescriptionKey: string;
                seoBlocksKey: string;
            };
        };
        helper: {
            group: {
                slug: string;
                displayTitle: string;
                displayDescription: string;
            };
            template: {
                slug: string;
                displayName: string;
                displayDescription: string;
                templateParams: string;
                creditsOverride: string;
            };
        };
        option: {
            generationType: Record<string, string>;
            resolution: Record<string, string>;
            effectType: Record<string, string>;
            inputImageCount: {
                one: string;
                two: string;
            };
        };
        table: {
            group: {
                slug: string;
                nameKey: string;
                description: string;
                sortOrder: string;
                status: string;
                actions: string;
            };
            template: {
                slug: string;
                nameKey: string;
                group: string;
                sortOrder: string;
                status: string;
                actions: string;
            };
        };
        status: {
            draft: {
                label: string;
            };
            active: {
                label: string;
            };
            hidden: {
                label: string;
            };
        };
        empty: {
            group: {
                text: string;
            };
            template: {
                text: string;
            };
        };
        message: {
            delete: {
                group: string;
                template: string;
            };
            upload: {
                failed: string;
            };
            json: {
                invalid: string;
            };
            form: {
                invalid: string;
            };
        };
    };
}

export interface AppDictionary {
    authPanel: AuthPanelDictionary;
    header: HeaderDictionary;
    footer: FooterDictionary;
    component: ComponentDictionary;
    tools: ToolsDictionary;
    pages: PagesDictionary;
    tasks: TasksDictionary;
    workspace: WorkspaceDictionary;
    marketing: MarketingDictionary;
    errorPages: ErrorPagesDictionary;
    app: AppNamespaceDictionary;
    admin: AdminDictionary;
    auth: AuthDictionary;
}

export type PartialAppDictionary = DeepPartial<AppDictionary>;
