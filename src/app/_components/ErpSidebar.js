'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HiArrowLeft, HiArrowRight, HiX } from 'react-icons/hi';
import { getLocalStorage, setLocalStorage } from '../_utils/localStorage';
import { useSidebar } from './SidebarContext';
import { usePermissionsContext } from './PermissionsContext';

const ErpSidebar = ({ onBarModeChange = () => {} }) => {
    const pathname = usePathname();
    const { mobileOpen, closeMobile } = useSidebar();
    const { hasPermissionInModule, loaded: permissionsLoaded } = usePermissionsContext();
    const [isBarMode, setIsBarMode] = useState(false);
    const [isBanglaMode, setIsBanglaMode] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [cachedMenuKeys, setCachedMenuKeys] = useState(null);

    // Detect mobile screen
    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    useEffect(() => {
        const savedBarMode = getLocalStorage('isBarMode');
        const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
        setIsBanglaMode(savedBanglaMode);
        if (savedBarMode) {
            const mode = savedBarMode === 'true';
            setIsBarMode(mode);
            onBarModeChange(mode);
        }
        // Load cached menu keys on client mount
        try {
            const cached = getLocalStorage('sidebar_allowed_keys');
            if (cached) setCachedMenuKeys(JSON.parse(cached));
        } catch { /* ignore */ }
    }, [onBarModeChange]);

    const toggleBarMode = () => {
        const newBarMode = !isBarMode;
        setIsBarMode(newBarMode);
        setLocalStorage('isBarMode', newBarMode);
        onBarModeChange(newBarMode);
    };

    useEffect(() => {
        if (isBarMode) {
            document.body.classList.add('bar');
        } else {
            document.body.classList.remove('bar');
        }
    }, [isBarMode]);

    // Close sidebar on route change (mobile)
    useEffect(() => {
        if (isMobile) {
            closeMobile();
        }
    }, [pathname]);

    const allMenuItems = [
    { label: isBanglaMode ? 'অ্যাকাউন্ট' : 'Account', link: '/module/account', moduleKey: 'account' },
    { label: isBanglaMode ? 'প্রশাসন' : 'Administration', link: '/module/administration', moduleKey: 'administration' },
    { label: isBanglaMode ? 'গ্রাহক' : 'Customer', link: '/module/customer', moduleKey: 'customer' },
    { label: isBanglaMode ? 'সরবরাহকারী' : 'Supplier', link: '/module/supplier', moduleKey: 'supplier' },
    { label: isBanglaMode ? 'পণ্য' : 'Product', link: '/module/product', moduleKey: 'product' },
    { label: isBanglaMode ? 'খরচ' : 'Expenditure', link: '/module/expenditure', moduleKey: 'expenditure' },
    { label: isBanglaMode ? 'বিক্রয়' : 'Sale', link: '/module/sale', moduleKey: 'sale' },
    { label: isBanglaMode ? 'বিক্রয় ফেরত' : 'Sale Return', link: '/module/sale_return', moduleKey: 'sale_return' },
    { label: isBanglaMode ? 'উৎপাদন' : 'Manufacture', link: '/module/manufacture', moduleKey: 'manufacture' },
    { label: isBanglaMode ? 'ইনভেন্টরি লস' : 'Inventory Loss', link: '/module/inventory_loss', moduleKey: 'damage_product' },
    { label: isBanglaMode ? 'স্টক' : 'Stock', link: '/module/stock', moduleKey: 'stock' },
    { label: isBanglaMode ? 'সরবরাহ' : 'Supply', link: '/module/supply', moduleKey: 'supply' },
    { label: isBanglaMode ? 'রিপোর্ট' : 'Report', link: '/module/report', moduleKey: 'report' },
];

    // When permissions load, update the cache so next render is instant
    useEffect(() => {
        if (permissionsLoaded) {
            const allowedKeys = allMenuItems
                .filter((item) => hasPermissionInModule(item.moduleKey))
                .map((item) => item.moduleKey);
            setCachedMenuKeys(allowedKeys);
            setLocalStorage('sidebar_allowed_keys', JSON.stringify(allowedKeys));
        }
    }, [permissionsLoaded]);

    // Drag-to-scroll for sidebar
    const sidebarListRef = useRef(null);
    const isDragging = useRef(false);
    const dragStartY = useRef(0);
    const scrollStartTop = useRef(0);

    const onMouseDown = (e) => {
        if (e.button !== 0) return;
        isDragging.current = true;
        dragStartY.current = e.clientY;
        scrollStartTop.current = sidebarListRef.current?.scrollTop || 0;
        e.preventDefault();
    };

    const onMouseMove = useCallback((e) => {
        if (!isDragging.current || !sidebarListRef.current) return;
        const delta = dragStartY.current - e.clientY;
        sidebarListRef.current.scrollTop = scrollStartTop.current + delta;
    }, []);

    const onMouseUp = useCallback(() => {
        isDragging.current = false;
    }, []);

    useEffect(() => {
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
        return () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };
    }, [onMouseMove, onMouseUp]);

    // Use real permissions if loaded; fall back to cache to avoid empty-then-full flash
    const menuItems = permissionsLoaded
        ? allMenuItems.filter((item) => hasPermissionInModule(item.moduleKey))
        : cachedMenuKeys
            ? allMenuItems.filter((item) => cachedMenuKeys.includes(item.moduleKey))
            : [];

    // Mobile: overlay drawer
    if (isMobile) {
        return (
            <>
                {/* Backdrop */}
                {mobileOpen && (
                    <div
                        className="fixed inset-0 bg-black bg-opacity-50 z-40"
                        onClick={closeMobile}
                    />
                )}
                {/* Drawer */}
                <div
                    className={`fixed top-0 left-0 h-full w-[250px] bg-white shadow-lg z-50 transform transition-transform duration-300 ${
                        mobileOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
                >
                    <div className="flex items-center justify-between p-4 border-b">
                        <span className="font-bold text-gray-800">Menu</span>
                        <button onClick={closeMobile} className="p-1 rounded hover:bg-gray-200">
                            <HiX className="w-5 h-5" />
                        </button>
                    </div>
                    <ul
                        ref={sidebarListRef}
                        onMouseDown={onMouseDown}
                        className="space-y-2 p-3 overflow-y-auto h-[calc(100%-60px)] cursor-grab active:cursor-grabbing select-none scrollbar-hide"
                    >
                        {menuItems.map((section, index) => (
                            <li key={index}>
                                <Link
                                    href={section.link}
                                    onClick={closeMobile}
                                    className={`flex items-center w-full h-10 px-3 rounded-lg font-semibold cursor-pointer transition duration-200 ${
                                        pathname === section.link
                                            ? 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                                            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                    }`}
                                >
                                    {section.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </>
        );
    }

    // Desktop: original sidebar
    return (
        <div
            className={`fixed top-[72px] left-0 transition-all duration-300 ${
                isBarMode ? 'w-[30px]' : 'w-[185px]'
            } bg-white p-2 shadow-lg h-[calc(100vh-72px)] z-40 hidden md:block`}
        >
            <button
                onClick={toggleBarMode}
                className={`absolute right-[-20px] top-1/2 transform -translate-y-1/2 p-2 rounded-full border focus:outline-none shadow-md ${
                    isBarMode ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                }`}
                style={{ zIndex: 50 }}
            >
                {isBarMode ? <HiArrowRight /> : <HiArrowLeft />}
            </button>
            <ul
                ref={sidebarListRef}
                onMouseDown={onMouseDown}
                className="space-y-2 overflow-y-auto h-full cursor-grab active:cursor-grabbing select-none scrollbar-hide"
            >
                {menuItems.map((section, index) => (
                    <li key={index}>
                        <Link
                            href={section.link}
                            className={`flex items-center justify-center w-full h-10 p-2 rounded-lg text-center font-semibold cursor-pointer transition duration-200 ${
                                pathname === section.link
                                    ? 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                        >
                            {!isBarMode && section.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default ErpSidebar;
