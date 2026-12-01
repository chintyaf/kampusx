import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Dropdown } from 'react-bootstrap';
import { useAuth } from '@/context/AuthContext';
import userImg from '@/assets/images/user-placeholder.avif';

import {
	LogOut,
	Home,
	Settings,
	User,
	Award,
	Ticket,
	GraduationCap,
	Trophy,
	Gift,
	Users,
	ShieldCheck,
	LayoutDashboard,
	ChevronRight,
	BriefcaseBusiness,
	FileCheck,
	Activity,
	UserPlus,
} from 'lucide-react';

// ==========================================
// MENU CONFIGURATION
// ==========================================

const MENU_SECTIONS = [
	{
		title: 'Akun',
		items: [
			{
				icon: Settings,
				label: 'Pengaturan Akun',
				to: '/settings',
				color: '#64748b',
				bg: '#f1f5f9',
				border: '#cbd5e1',
				show: () => true,
			},
			{
				icon: Home,
				label: 'Beranda',
				to: '/',
				color: '#64748b',
				bg: '#f1f5f9',
				border: '#cbd5e1',
				show: () => true,
			},
		],
	},
	{
		title: 'Aktivitas Saya',
		items: [
			{
				icon: Ticket,
				label: 'Tiket Saya',
				to: '/my-tickets',
				color: '#db2777',
				bg: '#fdf2f8',
				border: '#fbcfe8',
				show: () => true,
			},
			{
				icon: GraduationCap,
				label: 'Learning dashboard',
				to: '/learning',
				color: '#6c5ce7',
				bg: '#ede9fe',
				border: '#c4b5fd',
				show: () => true,
			},
			{
				icon: Award,
				label: 'Sertifikat Saya',
				to: '/certificates',
				color: '#7c3aed',
				bg: '#f5f3ff',
				border: '#ddd6fe',
				show: () => true,
			},
			{
				icon: Trophy,
				label: 'Gamifikasi & Tier',
				to: '/gamification',
				color: '#d97706',
				bg: '#fef3c7',
				border: '#fde68a',
				show: () => true,
			},
			{
				icon: Gift,
				label: 'Reward AI',
				to: '/rewards',
				color: '#059669',
				bg: '#ecfdf5',
				border: '#a7f3d0',
				show: () => true,
			},
			{
				icon: BriefcaseBusiness,
				label: 'Portofolio SBT',
				to: '/my-portfolio',
				color: '#2563eb',
				bg: '#eff6ff',
				border: '#bfdbfe',
				show: () => true,
			},
		],
	},
	{
		title: 'Workspace',
		items: [
			{
				icon: Users,
				label: 'Portal Rekruter',
				to: '/recruiter/dashboard',
				color: '#7e22ce',
				bg: '#faf5ff',
				border: '#e9d5ff',
				show: (role) => role === 'recruiter' || role === 'admin',
			},
			{
				icon: LayoutDashboard,
				label: 'Kelola Event',
				to: '/organizer/dashboard',
				color: '#00699e',
				bg: '#f0f9ff',
				border: '#b9e7fe',
				show: (role) => role === 'admin' || role === 'organizer',
			},
			{
				icon: UserPlus,
				label: 'Pengajuan Organizer',
				to: '/apply-organizer',
				color: '#16a34a',
				bg: '#f0fdf4',
				border: '#bbf7d0',
				show: (role) => role !== 'admin' && role !== 'organizer',
			},
			{
				icon: ShieldCheck,
				label: 'Pusat Admin',
				to: '/admin/dashboard',
				color: '#d97706',
				bg: '#fefce8',
				border: '#fde68a',
				show: (role) => role === 'admin',
			},
			{
				icon: FileCheck,
				label: 'Kelola Kredensial SBT',
				to: '/admin/credential-management',
				color: '#dc2626',
				bg: '#fef2f2',
				border: '#fecaca',
				show: (role) => role === 'admin',
			},
			{
				icon: Activity,
				label: 'Log Integrasi AI (SRL)',
				to: '/admin/integration-logs',
				color: '#475569',
				bg: '#f8fafc',
				border: '#cbd5e1',
				show: (role) => role === 'admin',
			},
		],
	},
];

// ==========================================
// CUSTOM DROPDOWN TOGGLE
// ==========================================

const CustomToggle = React.forwardRef(({ children, onClick, isOpen }, ref) => (
	<div
		ref={ref}
		onClick={(e) => {
			e.preventDefault();
			onClick?.(e);
		}}
		className={`d-flex align-items-center profile-toggle ${isOpen ? 'open' : ''}`}
		role="button"
		tabIndex={0}
		aria-expanded={isOpen}
		onKeyDown={(e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				onClick?.(e);
			}
		}}
	>
		{children}
	</div>
));

CustomToggle.displayName = 'CustomToggle';

// ==========================================
// PROFILE DROPDOWN
// ==========================================

const ProfileDropdown = () => {
	const { user, logout } = useAuth();
	const navigate = useNavigate();

	const [open, setOpen] = useState(false);
	const [imgError, setImgError] = useState(false);
	const [isClosing, setIsClosing] = useState(false);

	const closeTimeout = useRef(null);

	const storageUrl = import.meta.env.VITE_STORAGE_URL;

	const avatarUrl = user?.avatar_path ? `${storageUrl}/${user.avatar_path}` : userImg;

	const displayName = user?.name || user?.email?.split('@')[0] || 'User';

	const role = user?.role || 'user';

	// --------------------------------------
	// DROPDOWN CONTROL
	// --------------------------------------

	const handleToggle = (nextOpen) => {
		clearTimeout(closeTimeout.current);

		if (nextOpen) {
			setOpen(true);
			setIsClosing(false);
			return;
		}

		setIsClosing(true);

		closeTimeout.current = setTimeout(() => {
			setOpen(false);
			setIsClosing(false);
		}, 150);
	};

	useEffect(() => {
		return () => clearTimeout(closeTimeout.current);
	}, []);

	const closeImmediately = () => {
		clearTimeout(closeTimeout.current);
		setOpen(false);
		setIsClosing(false);
	};

	// --------------------------------------
	// NAVIGATION
	// --------------------------------------

	const handleProfileClick = () => {
		handleToggle(false);
		navigate(`/profile/${user.id}`);
	};

	const handleLogout = async () => {
		closeImmediately();
		await logout();
		navigate('/');
	};

	if (!user) return null;

	// --------------------------------------
	// RENDER MENU SECTION
	// --------------------------------------

	const renderMenuSection = (section) => {
		const visibleItems = section.items.filter((item) => item.show(role));

		if (!visibleItems.length) return null;

		return (
			<div key={section.title} className="profile-menu-section">
				<div
					className="px-2 pt-2 pb-1"
					style={{
						fontSize: '10px',
						fontWeight: 700,
						letterSpacing: '0.07em',
						color: '#94a3b8',
						textTransform: 'uppercase',
					}}
				>
					{section.title}
				</div>

				{visibleItems.map((item) => {
					const Icon = item.icon;

					return (
						<Dropdown.Item
							as={NavLink}
							key={item.to}
							to={item.to}
							onClick={() => handleToggle(false)}
							className="d-flex align-items-center rounded mb-1 profile-menu-item"
						>
							<div
								className="d-flex align-items-center justify-content-center profile-icon-box"
								style={{
									background: item.bg,
									border: `1.5px solid ${item.border}`,
								}}
							>
								<Icon size={14} color={item.color} strokeWidth={2} />
							</div>

							<span style={{ flex: 1 }}>{item.label}</span>

							<ChevronRight size={13} color="#cbd5e1" />
						</Dropdown.Item>
					);
				})}
			</div>
		);
	};

	// ======================================
	// MAIN RENDER
	// ======================================

	return (
		<Dropdown show={open} onToggle={handleToggle} align="end">
			{/* Profile Toggle */}
			<Dropdown.Toggle as={CustomToggle} isOpen={open} id="dropdown-profile">
				{!imgError ? (
					<img
						src={avatarUrl}
						alt="User"
						onError={() => setImgError(true)}
						className="profile-avatar profile-avatar-sm"
					/>
				) : (
					<div className="d-flex align-items-center justify-content-center profile-fallback profile-fallback-sm">
						<User size={14} strokeWidth={2} />
					</div>
				)}

				<span
					className="text-truncate d-none d-sm-inline"
					style={{
						fontSize: '12px',
						fontWeight: 600,
						color: '#0f172a',
						maxWidth: '90px',
					}}
				>
					{displayName}
				</span>

				<ChevronRight
					className="d-none d-sm-inline ms-1"
					size={13}
					strokeWidth={2.5}
					style={{
						color: '#94a3b8',
						transition: 'transform 0.2s ease',
						transform: open ? 'rotate(-90deg)' : 'rotate(90deg)',
						flexShrink: 0,
					}}
				/>
			</Dropdown.Toggle>

			{/* Dropdown Panel */}
			<Dropdown.Menu
				className="p-0 border-0 mt-3"
				style={{
					borderRadius: 7,
					backgroundColor: 'transparent',
					zIndex: 99999,
				}}
			>
				<div
					className={`shadow-sm ${isClosing ? 'pop-out' : 'pop-down'} no-scrollbar`}
					style={{
						width: '280px',
						maxHeight: 'min(50vh, 560px)',
						overflowY: 'auto',
						overflowX: 'hidden',

						// Scrolling optimization
						overscrollBehavior: 'contain',
						WebkitOverflowScrolling: 'touch',
						scrollbarGutter: 'stable',

						// Appearance
						borderRadius: 7,
						border: '1.2px solid var(--border-md)',
						backgroundColor: '#fff',
					}}
				>
					{/* User Header */}
					<div
						onClick={handleProfileClick}
						className="d-flex align-items-center p-3 border-bottom"
						style={{
							gap: 11,
							cursor: 'pointer',
							transition: 'background-color 0.2s ease',
						}}
						onMouseOver={(e) => {
							e.currentTarget.style.backgroundColor = '#f8fafc';
						}}
						onMouseOut={(e) => {
							e.currentTarget.style.backgroundColor = 'transparent';
						}}
					>
						{!imgError ? (
							<img
								src={avatarUrl}
								alt="User"
								onError={() => setImgError(true)}
								className="profile-avatar profile-avatar-md"
							/>
						) : (
							<div className="d-flex align-items-center justify-content-center profile-fallback profile-fallback-md">
								<User size={18} strokeWidth={2} />
							</div>
						)}

						<div style={{ minWidth: 0 }}>
							<div
								className="text-truncate"
								style={{
									fontSize: 14,
									fontWeight: 700,
									color: 'var(--color-text)',
									lineHeight: 1.25,
								}}
							>
								{displayName}
							</div>

							{user.email && (
								<div
									className="text-truncate mt-1"
									style={{
										fontSize: 11,
										color: 'var(--bahama-blue-700)',
									}}
								>
									{user.email}
								</div>
							)}

							<div
								className="mt-1"
								style={{
									fontSize: 10,
									color: '#94a3b8',
									textTransform: 'capitalize',
								}}
							>
								{role}
							</div>
						</div>
					</div>

					{/* Grouped Menu */}
					<div className="p-2">
						{MENU_SECTIONS.map(renderMenuSection)}

						<Dropdown.Divider
							style={{
								margin: '8px 0 6px',
								opacity: 0.1,
							}}
						/>

						{/* Logout */}
						<Dropdown.Item
							onClick={handleLogout}
							className="d-flex align-items-center rounded mt-1 profile-menu-item danger"
						>
							<div
								className="d-flex align-items-center justify-content-center profile-icon-box"
								style={{
									background: '#fff5f5',
									border: '1.5px solid #fecaca',
								}}
							>
								<LogOut size={14} color="#ef4444" strokeWidth={2} />
							</div>

							<span style={{ flex: 1 }}>Logout</span>
						</Dropdown.Item>
					</div>
				</div>
			</Dropdown.Menu>
		</Dropdown>
	);
};

export default ProfileDropdown;
