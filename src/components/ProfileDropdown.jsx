import React, { useState, useRef, useEffect } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, User as UserIcon, LogOut, User, Globe, Coins, Flag, ArrowLeft, Search, ShieldCheck, Camera, UserCog, UserPlus, Users, X, CheckCircle2, Building, Store } from "lucide-react";
import { useAuth, useCurrency, useLanguage } from "../context";
import { useNavigate } from "react-router-dom";

export function ProfileDropdown({
    onAccount,
    onLogout,
}) {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const {
        user,
        accounts = [],
        switchAccount,
        removeAccount,
        logoutAll,
        isSwitchingAccount = false,
        switchError = null,
        clearSwitchError,
    } = useAuth();
    const navigate = useNavigate();
    const dropdownRef = useRef(null);

    const isOwner = !user?.is_sub_id && user?.role !== 'sub_id' && user?.role !== 'SUB_ID';
    const isBranchManager = Boolean(user && (user.is_sub_id || user.role === 'sub_id' || user.role === 'SUB_ID') && user.branch_id);
    
    // Profile Photo & Camera Menu States
    const getResolvedProfilePic = () => {
        const local = localStorage.getItem("profile_photo");
        if (local) return local;
        const pic = user?.profilePhoto || user?.profilePictureUrl || user?.profile_picture_url || null;
        if (pic) {
            return pic.startsWith('http') ? pic : `https://api.bnxmail.com${pic.startsWith('/') ? '' : '/'}${pic}`;
        }
        if (user?.profilePicture || user?.profile_picture) {
            const uName = user.username || user.name || (user.email ? user.email.split('@')[0] : null);
            if (uName) return `https://api.bnxmail.com/api/users/profile-picture/${encodeURIComponent(uName)}`;
        }
        return null;
    };

    const [profilePhoto, setProfilePhoto] = useState(getResolvedProfilePic);
    const [imgError, setImgError] = useState(false);
    const [isCameraMenuOpen, setIsCameraMenuOpen] = useState(false);
    const [isViewPhotoModalOpen, setIsViewPhotoModalOpen] = useState(false);
    const fileInputRef = useRef(null);

    useEffect(() => {
        const resolved = getResolvedProfilePic();
        setProfilePhoto(resolved);
        setImgError(false);
    }, [user?.profilePhoto, user?.profilePictureUrl, user?.profile_picture_url, user?.profilePicture, user?.username, user?.email]);

    useEffect(() => {
        const handleOpen = () => setOpen(true);
        const handleClose = () => {
            setIsCameraMenuOpen(false);
            setOpen(false);
        };
        window.addEventListener('cliks:onboarding-profile-open', handleOpen);
        window.addEventListener('cliks:onboarding-profile-close', handleClose);
        return () => {
            window.removeEventListener('cliks:onboarding-profile-open', handleOpen);
            window.removeEventListener('cliks:onboarding-profile-close', handleClose);
        };
    }, []);

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                alert("Please select an image file smaller than 5MB.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result;
                localStorage.setItem("profile_photo", base64String);
                setProfilePhoto(base64String);
                setImgError(false);
                alert("Profile photo updated successfully!");
            };
            reader.readAsDataURL(file);
        }
    };
    
    // Country Selector State
    const [isCountrySelectorOpen, setIsCountrySelectorOpen] = useState(false);
    const [countrySearchQuery, setCountrySearchQuery] = useState("");
    
    // Beta Trust Selector State
    const [, setIsTrustOpen] = useState(false);
    
    // Currency & Country Context
    const { currency, setCurrency, country: selectedCountry, setCountry: setSelectedCountry } = useCurrency();

    // Currency Selector State
    const [isCurrencySelectorOpen, setIsCurrencySelectorOpen] = useState(false);
    const [currencySearchQuery, setCountrySearchQueryCurrency] = useState("");
    const selectedCurrency = `${currency.code} (${currency.symbol})`;

    const countries = [
        { name: "Afghanistan", flag: "🇦🇫" },
        { name: "Albania", flag: "🇦🇱" },
        { name: "Algeria", flag: "🇩🇿" },
        { name: "Andorra", flag: "🇦🇩" },
        { name: "Angola", flag: "🇦🇴" },
        { name: "Antigua and Barbuda", flag: "🇦🇬" },
        { name: "Argentina", flag: "🇦🇷" },
        { name: "Armenia", flag: "🇦🇲" },
        { name: "Australia", flag: "🇦🇺" },
        { name: "Austria", flag: "🇦🇹" },
        { name: "Azerbaijan", flag: "🇦🇿" },
        { name: "Bahamas", flag: "🇧🇸" },
        { name: "Bahrain", flag: "🇧🇭" },
        { name: "Bangladesh", flag: "🇧🇩" },
        { name: "Barbados", flag: "🇧🇧" },
        { name: "Belarus", flag: "🇧🇾" },
        { name: "Belgium", flag: "🇧🇪" },
        { name: "Belize", flag: "🇧🇿" },
        { name: "Benin", flag: "🇧🇯" },
        { name: "Bhutan", flag: "🇧🇹" },
        { name: "Bolivia", flag: "🇧🇴" },
        { name: "Bosnia and Herzegovina", flag: "🇧🇦" },
        { name: "Botswana", flag: "🇧🇼" },
        { name: "Brazil", flag: "🇧🇷" },
        { name: "Brunei", flag: "🇧🇳" },
        { name: "Bulgaria", flag: "🇧🇬" },
        { name: "Burkina Faso", flag: "🇧🇫" },
        { name: "Burundi", flag: "🇧🇮" },
        { name: "Cambodia", flag: "🇰🇭" },
        { name: "Cameroon", flag: "🇨🇲" },
        { name: "Canada", flag: "🇨🇦" },
        { name: "Cape Verde", flag: "🇨🇻" },
        { name: "Central African Republic", flag: "🇨🇫" },
        { name: "Chad", flag: "🇹🇩" },
        { name: "Chile", flag: "🇨🇱" },
        { name: "China", flag: "🇨🇳" },
        { name: "Colombia", flag: "🇨🇴" },
        { name: "Comoros", flag: "🇰🇲" },
        { name: "Congo", flag: "🇨🇬" },
        { name: "Costa Rica", flag: "🇨🇷" },
        { name: "Croatia", flag: "🇭🇷" },
        { name: "Cuba", flag: "🇨🇺" },
        { name: "Cyprus", flag: "🇨🇾" },
        { name: "Czech Republic", flag: "🇨🇿" },
        { name: "Democratic Republic of the Congo", flag: "🇨🇩" },
        { name: "Denmark", flag: "🇩🇰" },
        { name: "Djibouti", flag: "🇩🇯" },
        { name: "Dominica", flag: "🇩🇲" },
        { name: "Dominican Republic", flag: "🇩🇴" },
        { name: "Ecuador", flag: "🇪🇨" },
        { name: "Egypt", flag: "🇪🇬" },
        { name: "El Salvador", flag: "🇸🇻" },
        { name: "Equatorial Guinea", flag: "🇬🇶" },
        { name: "Eritrea", flag: "🇪🇷" },
        { name: "Estonia", flag: "🇪🇪" },
        { name: "Eswatini", flag: "🇸🇿" },
        { name: "Ethiopia", flag: "🇪🇹" },
        { name: "Fiji", flag: "🇫🇯" },
        { name: "Finland", flag: "🇫🇮" },
        { name: "France", flag: "🇫🇷" },
        { name: "Gabon", flag: "🇬🇦" },
        { name: "Gambia", flag: "🇬🇲" },
        { name: "Georgia", flag: "🇬🇪" },
        { name: "Germany", flag: "🇩🇪" },
        { name: "Ghana", flag: "🇬🇭" },
        { name: "Greece", flag: "🇬🇷" },
        { name: "Grenada", flag: "🇬🇩" },
        { name: "Guatemala", flag: "🇬🇹" },
        { name: "Guinea", flag: "🇬🇳" },
        { name: "Guinea-Bissau", flag: "🇬🇼" },
        { name: "Guyana", flag: "🇬🇾" },
        { name: "Haiti", flag: "🇭🇹" },
        { name: "Honduras", flag: "🇭🇳" },
        { name: "Hungary", flag: "🇭🇺" },
        { name: "Iceland", flag: "🇮🇸" },
        { name: "India", flag: "🇮🇳" },
        { name: "Indonesia", flag: "🇮🇩" },
        { name: "Iran", flag: "🇮🇷" },
        { name: "Iraq", flag: "🇮🇶" },
        { name: "Ireland", flag: "🇮🇪" },
        { name: "Israel", flag: "🇮🇱" },
        { name: "Italy", flag: "🇮🇹" },
        { name: "Ivory Coast", flag: "🇨🇮" },
        { name: "Jamaica", flag: "🇯🇲" },
        { name: "Japan", flag: "🇯🇵" },
        { name: "Jordan", flag: "🇯🇴" },
        { name: "Kazakhstan", flag: "🇰🇿" },
        { name: "Kenya", flag: "🇰🇪" },
        { name: "Kiribati", flag: "🇰🇮" },
        { name: "Kosovo", flag: "🇽🇰" },
        { name: "Kuwait", flag: "🇰🇼" },
        { name: "Kyrgyzstan", flag: "🇰🇬" },
        { name: "Laos", flag: "🇱🇦" },
        { name: "Latvia", flag: "🇱🇻" },
        { name: "Lebanon", flag: "🇱🇧" },
        { name: "Lesotho", flag: "🇱🇸" },
        { name: "Liberia", flag: "🇱🇷" },
        { name: "Libya", flag: "🇱🇾" },
        { name: "Liechtenstein", flag: "🇱🇮" },
        { name: "Lithuania", flag: "🇱🇹" },
        { name: "Luxembourg", flag: "🇱🇺" },
        { name: "Madagascar", flag: "🇲🇬" },
        { name: "Malawi", flag: "🇲🇼" },
        { name: "Malaysia", flag: "🇲🇾" },
        { name: "Maldives", flag: "🇲🇻" },
        { name: "Mali", flag: "🇲🇱" },
        { name: "Malta", flag: "🇲🇹" },
        { name: "Marshall Islands", flag: "🇲🇭" },
        { name: "Mauritania", flag: "🇲🇷" },
        { name: "Mauritius", flag: "🇲🇺" },
        { name: "Mexico", flag: "🇲🇽" },
        { name: "Micronesia", flag: "🇫🇲" },
        { name: "Moldova", flag: "🇲🇩" },
        { name: "Monaco", flag: "🇲🇨" },
        { name: "Mongolia", flag: "🇲🇳" },
        { name: "Montenegro", flag: "🇲🇪" },
        { name: "Morocco", flag: "🇲🇦" },
        { name: "Mozambique", flag: "🇲🇿" },
        { name: "Myanmar", flag: "🇲🇲" },
        { name: "Namibia", flag: "🇳🇦" },
        { name: "Nauru", flag: "🇳🇷" },
        { name: "Nepal", flag: "🇳🇵" },
        { name: "Netherlands", flag: "🇳🇱" },
        { name: "New Zealand", flag: "🇳🇿" },
        { name: "Nicaragua", flag: "🇳🇮" },
        { name: "Niger", flag: "🇳🇪" },
        { name: "Nigeria", flag: "🇳🇬" },
        { name: "North Korea", flag: "🇰🇵" },
        { name: "North Macedonia", flag: "🇲🇰" },
        { name: "Norway", flag: "🇳🇴" },
        { name: "Oman", flag: "🇴🇲" },
        { name: "Pakistan", flag: "🇵🇰" },
        { name: "Palau", flag: "🇵🇼" },
        { name: "Palestine", flag: "🇵🇸" },
        { name: "Panama", flag: "🇵🇦" },
        { name: "Papua New Guinea", flag: "🇵🇬" },
        { name: "Paraguay", flag: "🇵🇾" },
        { name: "Peru", flag: "🇵🇪" },
        { name: "Philippines", flag: "🇵🇭" },
        { name: "Poland", flag: "🇵🇱" },
        { name: "Portugal", flag: "🇵🇹" },
        { name: "Qatar", flag: "🇶🇦" },
        { name: "Romania", flag: "🇷🇴" },
        { name: "Russia", flag: "🇷🇺" },
        { name: "Rwanda", flag: "🇷🇼" },
        { name: "Saint Kitts and Nevis", flag: "🇰🇳" },
        { name: "Saint Lucia", flag: "🇱🇨" },
        { name: "Saint Vincent and the Grenadines", flag: "🇻🇨" },
        { name: "Samoa", flag: "🇼🇸" },
        { name: "San Marino", flag: "🇸🇲" },
        { name: "São Tomé and Príncipe", flag: "🇸🇹" },
        { name: "Saudi Arabia", flag: "🇸🇦" },
        { name: "Senegal", flag: "🇸🇳" },
        { name: "Serbia", flag: "🇷🇸" },
        { name: "Seychelles", flag: "🇸🇨" },
        { name: "Sierra Leone", flag: "🇸🇱" },
        { name: "Singapore", flag: "🇸🇬" },
        { name: "Slovakia", flag: "🇸🇰" },
        { name: "Slovenia", flag: "🇸🇮" },
        { name: "Solomon Islands", flag: "🇸🇧" },
        { name: "Somalia", flag: "🇸🇴" },
        { name: "South Africa", flag: "🇿🇦" },
        { name: "South Korea", flag: "🇰🇷" },
        { name: "South Sudan", flag: "🇸🇸" },
        { name: "Spain", flag: "🇪🇸" },
        { name: "Sri Lanka", flag: "🇱🇰" },
        { name: "Sudan", flag: "🇸🇩" },
        { name: "Suriname", flag: "🇸🇷" },
        { name: "Sweden", flag: "🇸🇪" },
        { name: "Switzerland", flag: "🇨🇭" },
        { name: "Syria", flag: "🇸🇾" },
        { name: "Tajikistan", flag: "🇹🇯" },
        { name: "Tanzania", flag: "🇹🇿" },
        { name: "Thailand", flag: "🇹🇭" },
        { name: "Timor-Leste", flag: "🇹🇱" },
        { name: "Togo", flag: "🇹🇬" },
        { name: "Tonga", flag: "🇹🇴" },
        { name: "Trinidad and Tobago", flag: "🇹🇹" },
        { name: "Tunisia", flag: "🇹🇳" },
        { name: "Turkey", flag: "🇹🇷" },
        { name: "Turkmenistan", flag: "🇹🇲" },
        { name: "Tuvalu", flag: "🇹🇻" },
        { name: "Uganda", flag: "🇺🇬" },
        { name: "Ukraine", flag: "🇺🇦" },
        { name: "United Arab Emirates", flag: "🇦🇪" },
        { name: "United Kingdom", flag: "🇬🇧" },
        { name: "United States", flag: "🇺🇸" },
        { name: "Uruguay", flag: "🇺🇾" },
        { name: "Uzbekistan", flag: "🇺🇿" },
        { name: "Vanuatu", flag: "🇻🇺" },
        { name: "Vatican City", flag: "🇻🇦" },
        { name: "Venezuela", flag: "🇻🇪" },
        { name: "Vietnam", flag: "🇻🇳" },
        { name: "Yemen", flag: "🇾🇪" },
        { name: "Zambia", flag: "🇿🇲" },
        { name: "Zimbabwe", flag: "🇿🇼" }
    ];

    const currencies = [
        { code: "AED", name: "UAE Dirham", symbol: "د.إ", flag: "🇦🇪", country: "UAE" },
        { code: "ARS", name: "Peso", symbol: "$", flag: "🇦🇷", country: "Argentina" },
        { code: "AUD", name: "Australian Dollar", symbol: "$", flag: "🇦🇺", country: "Australia" },
        { code: "BDT", name: "Taka", symbol: "৳", flag: "🇧🇩", country: "Bangladesh" },
        { code: "BHD", name: "Bahraini Dinar", symbol: ".د.ب", flag: "🇧🇭", country: "Bahrain" },
        { code: "BRL", name: "Real", symbol: "R$", flag: "🇧🇷", country: "Brazil" },
        { code: "CAD", name: "Canadian Dollar", symbol: "$", flag: "🇨🇦", country: "Canada" },
        { code: "CHF", name: "Swiss Franc", symbol: "CHF", flag: "🇨🇭", country: "Switzerland" },
        { code: "CLP", name: "Peso", symbol: "$", flag: "🇨🇱", country: "Chile" },
        { code: "CNY", name: "Yuan Renminbi", symbol: "¥", flag: "🇨🇳", country: "China" },
        { code: "COP", name: "Peso", symbol: "$", flag: "🇨🇴", country: "Colombia" },
        { code: "CRC", name: "Colón", symbol: "₡", flag: "🇨🇷", country: "Costa Rica" },
        { code: "CUP", name: "Cuban Peso", symbol: "₱", flag: "🇨🇺", country: "Cuba" },
        { code: "CZK", name: "Koruna", symbol: "Kč", flag: "🇨🇿", country: "Czech Republic" },
        { code: "DKK", name: "Krone", symbol: "kr", flag: "🇩🇰", country: "Denmark" },
        { code: "EGP", name: "Egyptian Pound", symbol: "£", flag: "🇪🇬", country: "Egypt" },
        { code: "ETB", name: "Birr", symbol: "Br", flag: "🇪🇹", country: "Ethiopia" },
        { code: "EUR", name: "Euro", symbol: "€", flag: "🇪🇺", country: "Eurozone" },
        { code: "GBP", name: "Pound Sterling", symbol: "£", flag: "🇬🇧", country: "United Kingdom" },
        { code: "GHS", name: "Cedi", symbol: "₵", flag: "🇬🇭", country: "Ghana" },
        { code: "HKD", name: "Hong Kong Dollar", symbol: "$", flag: "🇭🇰", country: "Hong Kong" },
        { code: "HUF", name: "Forint", symbol: "Ft", flag: "🇭🇺", country: "Hungary" },
        { code: "IDR", name: "Rupiah", symbol: "Rp", flag: "🇮🇩", country: "Indonesia" },
        { code: "ILS", name: "New Shekel", symbol: "₪", flag: "🇮🇱", country: "Israel" },
        { code: "INR", name: "Indian Rupee", symbol: "₹", flag: "🇮🇳", country: "India" },
        { code: "IQD", name: "Iraqi Dinar", symbol: "ع.د", flag: "🇮🇶", country: "Iraq" },
        { code: "IRR", name: "Rial", symbol: "﷼", flag: "🇮🇷", country: "Iran" },
        { code: "JMD", name: "Jamaican Dollar", symbol: "J$", flag: "🇯🇲", country: "Jamaica" },
        { code: "JPY", name: "Yen", symbol: "¥", flag: "🇯🇵", country: "Japan" },
        { code: "KES", name: "Kenyan Shilling", symbol: "KSh", flag: "🇰🇪", country: "Kenya" },
        { code: "KRW", name: "Won", symbol: "₩", flag: "🇰🇷", country: "South Korea" },
        { code: "KWD", name: "Kuwaiti Dinar", symbol: "د.ك", flag: "🇰🇼", country: "Kuwait" },
        { code: "LKR", name: "Sri Lankan Rupee", symbol: "Rs", flag: "🇱🇰", country: "Sri Lanka" },
        { code: "MAD", name: "Moroccan Dirham", symbol: "د.م.", flag: "🇲🇦", country: "Morocco" },
        { code: "MMK", name: "Kyat", symbol: "Ks", flag: "🇲🇲", country: "Myanmar" },
        { code: "MXN", name: "Peso", symbol: "$", flag: "🇲🇽", country: "Mexico" },
        { code: "MYR", name: "Ringgit", symbol: "RM", flag: "🇲🇾", country: "Malaysia" },
        { code: "NGN", name: "Naira", symbol: "₦", flag: "🇳🇬", country: "Nigeria" },
        { code: "NOK", name: "Krone", symbol: "kr", flag: "🇳🇴", country: "Norway" },
        { code: "NPR", name: "Nepalese Rupee", symbol: "रू", flag: "🇳🇵", country: "Nepal" },
        { code: "NZD", name: "New Zealand Dollar", symbol: "$", flag: "🇳🇿", country: "New Zealand" },
        { code: "OMR", name: "Omani Rial", symbol: "﷼", flag: "🇴🇲", country: "Oman" },
        { code: "PEN", name: "Sol", symbol: "S/", flag: "🇵🇪", country: "Peru" },
        { code: "PHP", name: "Philippine Peso", symbol: "₱", flag: "🇵🇭", country: "Philippines" },
        { code: "PKR", name: "Pakistani Rupee", symbol: "₨", flag: "🇵🇰", country: "Pakistan" },
        { code: "PLN", name: "Złoty", symbol: "zł", flag: "🇵🇱", country: "Poland" },
        { code: "PYG", name: "Guaraní", symbol: "₲", flag: "🇵🇾", country: "Paraguay" },
        { code: "QAR", name: "Qatari Riyal", symbol: "﷼", flag: "🇶🇦", country: "Qatar" },
        { code: "RUB", name: "Ruble", symbol: "₽", flag: "🇷🇺", country: "Russia" },
        { code: "SAR", name: "Saudi Riyal", symbol: "﷼", flag: "🇸🇦", country: "Saudi Arabia" },
        { code: "SEK", name: "Krona", symbol: "kr", flag: "🇸🇪", country: "Sweden" },
        { code: "SGD", name: "Singapore Dollar", symbol: "$", flag: "🇸🇬", country: "Singapore" },
        { code: "THB", name: "Baht", symbol: "฿", flag: "🇹🇭", country: "Thailand" },
        { code: "TND", name: "Tunisian Dinar", symbol: "د.ت", flag: "🇹🇳", country: "Tunisia" },
        { code: "TRY", name: "Turkish Lira", symbol: "₺", flag: "🇹🇷", country: "Turkey" },
        { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$", flag: "🇹🇼", country: "Taiwan" },
        { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh", flag: "🇹🇿", country: "Tanzania" },
        { code: "UAH", name: "Hryvnia", symbol: "₴", flag: "🇺🇦", country: "Ukraine" },
        { code: "UGX", name: "Ugandan Shilling", symbol: "USh", flag: "🇺🇬", country: "Uganda" },
        { code: "USD", name: "US Dollar", symbol: "$", flag: "🇺🇸", country: "United States" },
        { code: "VES", name: "Bolívar", symbol: "Bs.", flag: "🇻🇪", country: "Venezuela" },
        { code: "VND", name: "Dong", symbol: "₫", flag: "🇻🇳", country: "Vietnam" },
        { code: "ZAR", name: "Rand", symbol: "R", flag: "🇿🇦", country: "South Africa" }
    ];

    const filteredCountries = countries.filter(c => 
        c.name.toLowerCase().includes(countrySearchQuery.toLowerCase())
    );

    const filteredCurrencies = currencies.filter(c => 
        c.code.toLowerCase().includes(currencySearchQuery.toLowerCase()) ||
        c.name.toLowerCase().includes(currencySearchQuery.toLowerCase())
    );

    const countryFlagObj = countries.find(c => c.name === selectedCountry);
    const countryFlag = countryFlagObj ? countryFlagObj.flag : "🌐";

    const displayEmail = user?.email || "Guest";
    const emailPrefix = user?.email ? user.email.split('@')[0] : "User";

    const otherAccounts = (accounts || []).filter(acc => {
        if (!acc || !acc.email) return false;
        if (!user || !user.email) return true;
        return acc.email.toLowerCase() !== user.email.toLowerCase();
    });

    const rawDisplayName = (user?.displayName && String(user.displayName).trim())
        ? String(user.displayName).trim()
        : (user?.display_name && String(user.display_name).trim())
            ? String(user.display_name).trim()
            : (user?.fullName && String(user.fullName).trim())
                ? String(user.fullName).trim()
                : (user?.full_name && String(user.full_name).trim())
                    ? String(user.full_name).trim()
                    : user?.name || user?.username || emailPrefix;

    // Guard against cross-contamination: if candidate matches any other account's prefix, username, or display name, fall back to emailPrefix
    const isStaleFromOther = otherAccounts.some(other => {
        if (!other || !other.email) return false;
        const otherPrefix = other.email.toLowerCase().split('@')[0];
        const otherUser = String(other.username || '').toLowerCase().trim();
        const otherDisp = String(other.displayName || other.name || '').toLowerCase().trim();
        const candidate = rawDisplayName.toLowerCase().trim();
        return candidate === otherPrefix || (otherUser && candidate === otherUser) || (otherDisp && candidate === otherDisp);
    });

    const displayName = isStaleFromOther ? emailPrefix : rawDisplayName;
    const firstLetter = (displayName || emailPrefix || 'U').trim().charAt(0).toUpperCase();

    const handleAddAccount = () => {
        const CLIENT_ID = 'cliks-app';
        const redirectUri = encodeURIComponent(window.location.origin + '/auth');
        const BNX_AUTH_URL = 'https://www.b2auth.com';
        const state = 'cliks-app-add-account';
        try {
            sessionStorage.setItem('cliks_adding_account', 'true');
        } catch {}

        window.location.href = `${BNX_AUTH_URL}/?client_id=${CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}&prompt=login`;
    };

    // Calculate dynamic trust score
    const getBetaTrustScore = () => {
        if (!user) return { total: 85, base: 70, sub: 15, profile: 0, activity: 0 };
        const baseScore = 70;
        const subBonus = user.tier ? 15 : 0;
        const profileBonus = user.name && user.email ? 10 : 0;
        const todayStr = new Date().toDateString();
        const dailyActivity = Array.from(todayStr).reduce((acc, char) => acc + char.charCodeAt(0), 0) % 6;
        return {
            total: Math.min(100, baseScore + subBonus + profileBonus + dailyActivity),
            base: baseScore,
            sub: subBonus,
            profile: profileBonus,
            activity: dailyActivity
        };
    };
    const trustData = getBetaTrustScore();

    // Close on click outside & reset states
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpen(false);
                setIsCountrySelectorOpen(false);
                setIsCurrencySelectorOpen(false);
                setIsTrustOpen(false);
                setIsCameraMenuOpen(false);
                setCountrySearchQuery("");
                setCountrySearchQueryCurrency("");
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const styles = {
        container: {
            position: 'relative',
            display: 'inline-block',
        },
        triggerButton: {
            display: 'flex',
            alignItems: 'center',
            borderRadius: '999px',
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            fontSize: '13px',
            fontWeight: 700,
            color: '#FFFFFF',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            outline: 'none',
            height: '36px',
        },
        dropdownMenu: {
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            zIndex: 1000,
            width: '320px',
            maxHeight: 'min(560px, calc(100vh - 80px))',
            overflowY: 'auto',
            borderRadius: '20px',
            backgroundColor: '#ffffff',
            boxShadow: '0 12px 32px -4px rgba(16, 24, 40, 0.14), 0 4px 12px -2px rgba(16, 24, 40, 0.08)',
            border: '1px solid #e2e8f0',
            padding: '6px',
            scrollbarWidth: 'thin',
        },
        header: {
            padding: '12px',
            borderBottom: '1px solid #f3f4f6',
            marginBottom: '6px',
        },
        signedInText: {
            fontSize: '11px',
            fontWeight: 700,
            color: '#9ca3af',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '4px',
        },
        emailText: {
            fontSize: '13px',
            fontWeight: 700,
            color: '#111827',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
        },
        menuItem: {
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            width: '100%',
            textAlign: 'left',
            padding: '8px 10px',
            fontSize: '13px',
            fontWeight: 600,
            color: '#374151',
            backgroundColor: 'transparent',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
        },
        logoutItem: {
            color: '#D93025',
        },
        submenuHeader: {
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 10px',
            borderBottom: '1px solid #f3f4f6',
            marginBottom: '8px',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 800,
            color: '#111827',
            background: 'transparent',
            border: 'none',
            width: '100%',
            textAlign: 'left',
        },
        searchInputWrapper: {
            position: 'relative',
            margin: '0 8px 8px 8px',
        },
        searchInput: {
            width: '100%',
            padding: '8px 12px 8px 32px',
            fontSize: '13px',
            borderRadius: '10px',
            border: '1px solid #e5e7eb',
            outline: 'none',
            transition: 'border-color 0.15s ease',
            color: '#1f2937',
            fontWeight: '600',
        },
        searchIcon: {
            position: 'absolute',
            left: '10px',
            top: '50%',
            transform: 'translateY(-50%)',
            color: '#9ca3af',
        },
        countryList: {
            maxHeight: '200px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            padding: '0 4px',
        },
        countryItem: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            textAlign: 'left',
            padding: '8px 12px',
            fontSize: '13px',
            fontWeight: 650,
            color: '#4b5563',
            backgroundColor: 'transparent',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
        }
    };

    return (
        <div style={styles.container} ref={dropdownRef}>
            <button
                type="button"
                data-tour="profile-dropdown-toggle"
                onClick={() => setOpen(!open)}
                className="profile-trigger-btn"
                style={{
                    ...styles.triggerButton,
                    backgroundColor: open ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                    boxSizing: 'border-box',
                    maxWidth: '100%',
                    minWidth: 0
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = open ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.08)'}
            >
                <div className="profile-trigger-avatar" style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#135029',
                    flexShrink: 0,
                    overflow: 'hidden'
                }}>
                    {profilePhoto && !imgError ? (
                        <img 
                            src={profilePhoto} 
                            alt="Avatar" 
                            onError={() => setImgError(true)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                        />
                    ) : (
                        <span style={{ fontSize: '11px', fontWeight: '800', color: '#135029', lineHeight: 1, textTransform: 'uppercase' }}>
                            {firstLetter}
                        </span>
                    )}
                </div>
                <span className="profile-name-text" style={{ 
                    textTransform: 'none', 
                    letterSpacing: '0px',
                    fontSize: '13px',
                    fontWeight: '700',
                    minWidth: 0,
                    flex: '1 1 auto',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                }}>{displayName}</span>
                <ChevronDown
                    size={16}
                    className="profile-chevron"
                    style={{
                        flexShrink: 0,
                        transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.3s ease',
                        opacity: 0.8
                    }}
                />
            </button>
            <style>{`
                .profile-trigger-btn {
                    padding: 0 8px;
                    gap: 8px;
                }
                @media (min-width: 640px) {
                    .profile-trigger-btn {
                        padding: 0 10px;
                        gap: 10px;
                    }
                }
                @media (min-width: 1024px) {
                    .profile-trigger-btn {
                        padding: 0 12px;
                        gap: 10px;
                    }
                }
            `}</style>

            <AnimatePresence>
                {open && (
                    <motion.div
                        className="profile-dropdown-menu"
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                        style={styles.dropdownMenu}
                    >
                        {isCountrySelectorOpen ? (
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <button 
                                    onClick={() => { setIsCountrySelectorOpen(false); setCountrySearchQuery(""); }}
                                    style={styles.submenuHeader}
                                >
                                    <ArrowLeft size={16} />
                                    <span>Select Country</span>
                                </button>
                                
                                <div style={styles.searchInputWrapper}>
                                    <Search size={14} style={styles.searchIcon} />
                                    <input 
                                        type="text"
                                        placeholder="Search countries..."
                                        value={countrySearchQuery}
                                        onChange={(e) => setCountrySearchQuery(e.target.value)}
                                        style={styles.searchInput}
                                        onClick={(e) => e.stopPropagation()}
                                        autoFocus
                                    />
                                </div>

                                <div style={styles.countryList}>
                                    {filteredCountries.length > 0 ? (
                                        filteredCountries.map((c) => (
                                            <button
                                                key={c.name}
                                                onClick={() => {
                                                    setSelectedCountry(c.name);
                                                    setIsCountrySelectorOpen(false);
                                                    setCountrySearchQuery("");
                                                }}
                                                style={styles.countryItem}
                                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ fontSize: '16px' }}>{c.flag}</span>
                                                    <span>{c.name}</span>
                                                </div>
                                                {selectedCountry === c.name && (
                                                    <span style={{ color: '#10B981', fontSize: '11px', fontWeight: '800' }}>✓</span>
                                                )}
                                            </button>
                                        ))
                                    ) : (
                                        <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: '#9ca3af', fontWeight: '600' }}>
                                            No countries found
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : isCurrencySelectorOpen ? (
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <button 
                                    onClick={() => { setIsCurrencySelectorOpen(false); setCountrySearchQueryCurrency(""); }}
                                    style={styles.submenuHeader}
                                >
                                    <ArrowLeft size={16} />
                                    <span>Select Currency</span>
                                </button>
                                
                                <div style={styles.searchInputWrapper}>
                                    <Search size={14} style={styles.searchIcon} />
                                    <input 
                                        type="text"
                                        placeholder="Search currency..."
                                        value={currencySearchQuery}
                                        onChange={(e) => setCountrySearchQueryCurrency(e.target.value)}
                                        style={styles.searchInput}
                                        onClick={(e) => e.stopPropagation()}
                                        autoFocus
                                    />
                                </div>

                                <div style={styles.countryList}>
                                    {filteredCurrencies.length > 0 ? (
                                        filteredCurrencies.map((c) => (
                                            <button
                                                key={c.code}
                                                onClick={() => {
                                                    setCurrency({ code: c.code, symbol: c.symbol });
                                                    setIsCurrencySelectorOpen(false);
                                                    setCountrySearchQueryCurrency("");
                                                }}
                                                style={styles.countryItem}
                                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ fontSize: '16px' }}>{c.flag}</span>
                                                    <span style={{ 
                                                        fontSize: '11px', 
                                                        fontWeight: '800', 
                                                        background: '#f3f4f6', 
                                                        padding: '2px 6px', 
                                                        borderRadius: '4px',
                                                        color: '#4b5563',
                                                        minWidth: '28px',
                                                        textAlign: 'center'
                                                    }}>{c.symbol}</span>
                                                    <span>{c.code} - {c.name}</span>
                                                </div>
                                                {selectedCurrency === `${c.code} (${c.symbol})` && (
                                                    <span style={{ color: '#10B981', fontSize: '11px', fontWeight: '800' }}>✓</span>
                                                )}
                                            </button>
                                        ))
                                    ) : (
                                        <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: '#9ca3af', fontWeight: '600' }}>
                                            No currencies found
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <>
                                <div data-tour="profile-group-identity" style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    padding: '16px 12px 12px 12px',
                                    borderBottom: '1px solid #f3f4f6',
                                    textAlign: 'center'
                                }}>
                                    {/* Avatar circular */}
                                    <div style={{
                                        position: 'relative',
                                        width: '58px',
                                        height: '58px',
                                        borderRadius: '50%',
                                        backgroundColor: '#1A73E8',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#ffffff',
                                        fontSize: '24px',
                                        fontWeight: '750',
                                        marginBottom: '8px',
                                        boxShadow: '0 4px 12px rgba(26, 115, 232, 0.15)',
                                        overflow: 'visible'
                                    }}>
                                        {profilePhoto && !imgError ? (
                                            <img 
                                                src={profilePhoto} 
                                                alt="Profile" 
                                                onError={() => setImgError(true)}
                                                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} 
                                            />
                                        ) : (
                                            firstLetter
                                        )}
                                        
                                        {/* Camera Icon Overlap */}
                                        <div 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setIsCameraMenuOpen(!isCameraMenuOpen);
                                            }}
                                            style={{
                                                position: 'absolute',
                                                bottom: '-2px',
                                                right: '-2px',
                                                width: '22px',
                                                height: '22px',
                                                borderRadius: '50%',
                                                backgroundColor: '#ffffff',
                                                border: '1px solid #d1d5db',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                boxShadow: '0 2px 4px rgba(0,0,0,0.08)',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <Camera size={11} color="#5f6368" />
                                        </div>

                                        {isCameraMenuOpen && (
                                            <div style={{
                                                position: 'absolute',
                                                top: '68px',
                                                left: '50%',
                                                transform: 'translateX(-50%)',
                                                backgroundColor: '#ffffff',
                                                borderRadius: '12px',
                                                boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                                                border: '1px solid #e5e7eb',
                                                padding: '6px',
                                                zIndex: 1100,
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '2px',
                                                minWidth: '160px',
                                                textAlign: 'left'
                                            }}>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setIsCameraMenuOpen(false);
                                                        fileInputRef.current?.click();
                                                    }}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '8px',
                                                        padding: '8px 12px',
                                                        fontSize: '13px',
                                                        fontWeight: '600',
                                                        color: '#3c4043',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        cursor: 'pointer',
                                                        width: '100%',
                                                        textAlign: 'left'
                                                    }}
                                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                >
                                                    <Camera size={14} color="#5f6368" />
                                                    Add profile photo
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setIsCameraMenuOpen(false);
                                                        setIsViewPhotoModalOpen(true);
                                                    }}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '8px',
                                                        padding: '8px 12px',
                                                        fontSize: '13px',
                                                        fontWeight: '600',
                                                        color: '#3c4043',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        cursor: 'pointer',
                                                        width: '100%',
                                                        textAlign: 'left'
                                                    }}
                                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                >
                                                    <UserIcon size={14} color="#5f6368" />
                                                    View profile photo
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* User Name */}
                                    <div style={{
                                        fontSize: '14.5px',
                                        fontWeight: '750',
                                        color: '#111827',
                                        marginBottom: '2px',
                                        lineHeight: 1.2
                                    }} data-tour="profile-summary">
                                        {displayName}
                                    </div>

                                    {/* Email */}
                                    <div style={{
                                        fontSize: '12px',
                                        color: '#6b7280',
                                        marginBottom: '12px',
                                        maxWidth: '100%',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        fontWeight: '500'
                                    }}>
                                        {displayEmail}
                                    </div>

                                    {/* Manage Account Button */}
                                    <button
                                        type="button"
                                        data-tour="profile-manage-account"
                                        className="profile-manage-account-btn"
                                        onClick={() => {
                                            const token = localStorage.getItem('bnx_auth_token') ||
                                                          localStorage.getItem('books_auth_token') ||
                                                          localStorage.getItem('bnx_token') ||
                                                          localStorage.getItem('token') ||
                                                          localStorage.getItem('authToken');

                                            const targetUrl = token
                                                ? `https://account.beta-softnet.com/security?token=${encodeURIComponent(token)}`
                                                : 'https://account.beta-softnet.com/security';

                                            window.open(targetUrl, "_blank");
                                            setOpen(false);
                                        }}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            padding: '6px 14px',
                                            borderRadius: '999px',
                                            border: '1px solid #e5e7eb',
                                            backgroundColor: '#ffffff',
                                            fontSize: '12px',
                                            fontWeight: '700',
                                            color: '#374151',
                                            cursor: 'pointer',
                                            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                                            transition: 'all 0.15s ease',
                                            whiteSpace: 'nowrap',
                                            lineHeight: '1.2'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.backgroundColor = '#f9fafb';
                                            e.currentTarget.style.borderColor = '#d1d5db';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.backgroundColor = '#ffffff';
                                            e.currentTarget.style.borderColor = '#e5e7eb';
                                        }}
                                    >
                                        <UserCog size={13} color="#4b5563" style={{ flexShrink: 0 }} />
                                        <span style={{ whiteSpace: 'nowrap' }}>
                                            {t ? t('manageYourAccount', 'Manage your account') : 'Manage your account'}
                                        </span>
                                    </button>

                                    {/* Other Logged-in IDs & Account Switcher */}
                                    {otherAccounts.length > 0 && (
                                        <div style={{
                                            width: '100%',
                                            marginTop: '10px',
                                            paddingTop: '8px',
                                            borderTop: '1px solid #f1f5f9',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '4px'
                                        }}>
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '2px 4px 4px 4px',
                                                fontSize: '11px',
                                                fontWeight: '750',
                                                color: '#94a3b8',
                                                letterSpacing: '0.02em'
                                            }}>
                                                <span>
                                                    {isSwitchingAccount
                                                        ? (t ? t('switchingAccount', 'Switching account...') : 'Switching account...')
                                                        : (t ? t('switchAccount', 'Switch account') : 'Switch account')}
                                                </span>
                                                <span style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '600' }}>
                                                    {otherAccounts.length} {otherAccounts.length === 1 ? 'other ID' : 'other IDs'}
                                                </span>
                                            </div>

                                            {switchError && (
                                                <div
                                                    role="alert"
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: '6px',
                                                        padding: '6px 8px',
                                                        marginBottom: '4px',
                                                        borderRadius: '8px',
                                                        backgroundColor: '#fef2f2',
                                                        border: '1px solid #fecaca',
                                                        color: '#dc2626',
                                                        fontSize: '11px',
                                                        fontWeight: '600',
                                                        textAlign: 'left',
                                                    }}
                                                >
                                                    <span style={{ flex: 1 }}>{switchError}</span>
                                                    {clearSwitchError && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                clearSwitchError();
                                                            }}
                                                            style={{
                                                                background: 'transparent',
                                                                border: 'none',
                                                                color: '#dc2626',
                                                                cursor: 'pointer',
                                                                padding: '2px',
                                                                display: 'flex',
                                                            }}
                                                            aria-label="Dismiss switch error"
                                                        >
                                                            <X size={12} />
                                                        </button>
                                                    )}
                                                </div>
                                            )}

                                            <div style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '3px',
                                                maxHeight: '130px',
                                                overflowY: 'auto'
                                            }}>
                                                {otherAccounts.map((acc, idx) => {
                                                    const accName = (acc.displayName && String(acc.displayName).trim())
                                                        ? String(acc.displayName).trim()
                                                        : (acc.display_name && String(acc.display_name).trim())
                                                            ? String(acc.display_name).trim()
                                                            : (acc.fullName && String(acc.fullName).trim())
                                                                ? String(acc.fullName).trim()
                                                                : (acc.full_name && String(acc.full_name).trim())
                                                                    ? String(acc.full_name).trim()
                                                                    : acc.name || acc.username || (acc.email ? acc.email.split('@')[0] : 'User');
                                                    const accEmail = acc.email || acc.id || '';
                                                    const accInitial = (accName || accEmail || 'U').charAt(0).toUpperCase();

                                                    return (
                                                        <div
                                                            key={acc.id || acc.email || idx}
                                                            onClick={async () => {
                                                                if (isSwitchingAccount) return;
                                                                const result = await switchAccount?.(acc);
                                                                if (result?.success) {
                                                                    setOpen(false);
                                                                }
                                                            }}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                padding: '6px 8px',
                                                                borderRadius: '10px',
                                                                border: '1px solid #f1f5f9',
                                                                backgroundColor: '#fbfcfd',
                                                                cursor: isSwitchingAccount ? 'wait' : 'pointer',
                                                                opacity: isSwitchingAccount ? 0.65 : 1,
                                                                pointerEvents: isSwitchingAccount ? 'none' : 'auto',
                                                                transition: 'all 0.15s ease',
                                                                textAlign: 'left'
                                                            }}
                                                            onMouseEnter={(e) => {
                                                                e.currentTarget.style.backgroundColor = '#f1f5f9';
                                                                e.currentTarget.style.borderColor = '#e2e8f0';
                                                            }}
                                                            onMouseLeave={(e) => {
                                                                e.currentTarget.style.backgroundColor = '#fbfcfd';
                                                                e.currentTarget.style.borderColor = '#f1f5f9';
                                                            }}
                                                            title={`Switch to ${accName} (${accEmail})`}
                                                        >
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                                                                <div style={{
                                                                    width: '28px',
                                                                    height: '28px',
                                                                    borderRadius: '50%',
                                                                    backgroundColor: '#059669',
                                                                    color: '#ffffff',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    fontWeight: '750',
                                                                    fontSize: '12px',
                                                                    flexShrink: 0
                                                                }}>
                                                                    {acc.profilePhoto ? (
                                                                        <img 
                                                                            src={acc.profilePhoto.startsWith('http') ? acc.profilePhoto : `https://api.bnxmail.com${acc.profilePhoto.startsWith('/') ? '' : '/'}${acc.profilePhoto}`} 
                                                                            alt={accName} 
                                                                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                                                            style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} 
                                                                        />
                                                                    ) : (
                                                                        accInitial
                                                                    )}
                                                                </div>
                                                                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, textAlign: 'left', lineHeight: 1.25 }}>
                                                                    <div style={{
                                                                        fontSize: '12px',
                                                                        fontWeight: '700',
                                                                        color: '#1e293b',
                                                                        overflow: 'hidden',
                                                                        textOverflow: 'ellipsis',
                                                                        whiteSpace: 'nowrap'
                                                                    }}>
                                                                        {accName}
                                                                    </div>
                                                                    <div style={{
                                                                        fontSize: '11px',
                                                                        color: '#64748b',
                                                                        overflow: 'hidden',
                                                                        textOverflow: 'ellipsis',
                                                                        whiteSpace: 'nowrap',
                                                                        fontWeight: '500'
                                                                    }}>
                                                                        {accEmail}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                disabled={isSwitchingAccount}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    removeAccount?.(acc);
                                                                }}
                                                                title="Remove account from device"
                                                                style={{
                                                                    background: 'transparent',
                                                                    border: 'none',
                                                                    color: '#94a3b8',
                                                                    cursor: 'pointer',
                                                                    padding: '4px',
                                                                    borderRadius: '6px',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    marginLeft: '4px',
                                                                    flexShrink: 0,
                                                                    transition: 'all 0.15s ease'
                                                                }}
                                                                onMouseEnter={(e) => {
                                                                    e.currentTarget.style.color = '#ef4444';
                                                                    e.currentTarget.style.backgroundColor = '#fee2e2';
                                                                }}
                                                                onMouseLeave={(e) => {
                                                                    e.currentTarget.style.color = '#94a3b8';
                                                                    e.currentTarget.style.backgroundColor = 'transparent';
                                                                }}
                                                            >
                                                                <X size={13} />
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', padding: '4px 0 2px 0' }}>
                                    {(isOwner || isBranchManager) && (
                                        <div data-tour="profile-group-management" style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                                            {/* Manage Branches - strictly visible to OWNER only */}
                                            {isOwner && (
                                                <button
                                                    data-tour="profile-manage-branches"
                                                    onClick={() => {
                                                        navigate('/inventory/branches');
                                                        setOpen(false);
                                                    }}
                                                    style={styles.menuItem}
                                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                >
                                                    <Building size={16} color="#5f6368" />
                                                    <span>{t ? t('manageBranches', 'Manage Branches') : 'Manage Branches'}</span>
                                                </button>
                                            )}

                                            {/* Manage SubIDs - visible to Owner and Branch Managers */}
                                            <button
                                                data-tour="profile-manage-subids"
                                                onClick={() => {
                                                    navigate('/manage-subids');
                                                    setOpen(false);
                                                }}
                                                style={styles.menuItem}
                                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                            >
                                                <Users size={16} color="#5f6368" />
                                                <span>{isBranchManager ? (t ? t('manageShowroomSubIds', 'Manage Showroom Sub-IDs') : 'Manage Showroom Sub-IDs') : (t ? t('manageSubIds', 'Manage SubIDs') : 'Manage SubIDs')}</span>
                                            </button>
                                        </div>
                                    )}

                                    <button
                                        data-tour="profile-add-account"
                                        onClick={handleAddAccount}
                                        disabled={isSwitchingAccount}
                                        style={styles.menuItem}
                                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                    >
                                        <UserPlus size={16} color="#5f6368" />
                                        <span>{t ? t('addAnotherAccount', 'Add another account') : 'Add another account'}</span>
                                    </button>

                                    <div data-tour="profile-group-session" style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                                        <button
                                            data-tour="profile-sign-out-all"
                                            disabled={isSwitchingAccount}
                                            onClick={() => {
                                                logoutAll?.();
                                                setOpen(false);
                                                navigate('/auth');
                                            }}
                                            style={styles.menuItem}
                                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                        >
                                            <LogOut size={16} color="#5f6368" />
                                            <span>{t ? t('signOutAll', 'Sign out of all accounts') : 'Sign out of all accounts'}</span>
                                        </button>

                                        <div style={{ height: '1px', backgroundColor: '#f1f5f9', margin: '4px 6px' }} />

                                        <button
                                            disabled={isSwitchingAccount}
                                            onClick={async () => {
                                                await onLogout?.();
                                                setOpen(false);
                                            }}
                                            style={{ ...styles.menuItem, ...styles.logoutItem, justifyContent: 'center', fontWeight: '800' }}
                                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fef2f2'}
                                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                        >
                                            <LogOut size={16} />
                                            {t ? t('signOut', 'Sign out') : 'Sign out'}
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
            {/* Hidden Profile Photo Input Picker */}
            <input 
                type="file" 
                ref={fileInputRef} 
                accept="image/*" 
                onChange={handleFileChange} 
                style={{ display: 'none' }} 
            />

            {/* View Profile Photo Modal Overlay */}
            {isViewPhotoModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(8px)', padding: '1.812rem' }}>
                    <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.359rem', width: '100%', maxWidth: '400px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '1.359rem' }}>
                            <span style={{ fontSize: '15px', fontWeight: '800', color: '#1f2937' }}>Profile photo</span>
                            <button onClick={() => setIsViewPhotoModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.453rem', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
                        </div>
                        
                        {profilePhoto && !imgError ? (
                            <img src={profilePhoto} alt="Profile Large" style={{ width: '260px', height: '260px', borderRadius: '50%', objectFit: 'cover', border: '4px solid #1A73E8', boxShadow: '0 8px 24px rgba(26,115,232,0.15)' }} />
                        ) : (
                            <div style={{ width: '260px', height: '260px', borderRadius: '50%', backgroundColor: '#1A73E8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontSize: '96px', fontWeight: '800', boxShadow: '0 8px 24px rgba(26,115,232,0.15)' }}>
                                {firstLetter}
                            </div>
                        )}
                        
                        <div style={{ display: 'flex', gap: '0.906rem', marginTop: '1.812rem', width: '100%' }}>
                            <button 
                                onClick={() => {
                                    setIsViewPhotoModalOpen(false);
                                    fileInputRef.current?.click();
                                }}
                                style={{ flex: 1, padding: '10px', borderRadius: '12px', border: '1px solid #d1d5db', backgroundColor: '#ffffff', color: '#1A73E8', fontWeight: '800', fontSize: '13px', cursor: 'pointer' }}
                            >
                                Change photo
                            </button>
                            {profilePhoto && (
                                <button 
                                    onClick={() => {
                                        localStorage.removeItem("profile_photo");
                                        setProfilePhoto(null);
                                        setImgError(false);
                                        setIsViewPhotoModalOpen(false);
                                        alert("Profile photo removed successfully!");
                                    }}
                                    style={{ flex: 1, padding: '10px', borderRadius: '12px', border: '1px solid #fca5a5', backgroundColor: '#fef2f2', color: '#dc2626', fontWeight: '800', fontSize: '13px', cursor: 'pointer' }}
                                >
                                    Delete photo
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
