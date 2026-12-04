import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Dropdown, Badge } from 'react-bootstrap';
import { useAuth } from '../../../context/AuthContext';
import userImg from '../../../assets/images/user-placeholder.avif';
import {
	LogOut,
	Home,
	LayoutDashboard,
	ShieldCheck,
	ChevronRight,
	User,
	Award,
	Ticket,
	Settings,
	GraduationCap,
	Trophy,
	Gift,
	Users,
	Sparkles,
} from 'lucide-react';

// Komponen kustom untuk Trigger/Tombol Dropdown
const CustomToggle = React.forwardRef(({ children, onClick, isOpen }, ref) => (
	<div
		ref={ref}
		onClick={(e) => {
			e.preventDefault();
			onClick(e);
		}}
		className={`d-flex align-items-center profile-toggle ${isOpen ? 'open' : ''}`}
	>
		{children}
	</div>
));

const ProfileDropdown = () => {
	const { user, logout } = useAuth();

	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [imgError, setImgError] = useState(false);
	const [isClosing, setIsClosing] = useState(false);

	const backendstorageUrl = import.meta.env.VITE_STORAGE_URL;
	const avatarUrl = user?.avatar_path ? `${backendstorageUrl}/${user.avatar_path}` : null;
	// Fungsi custom untuk mengatur jeda penutupan
	const handleToggle = (nextOpen) => {
		if (nextOpen) {
			// Jika mau dibuka, langsung buka
			setOpen(true);
			setIsClosing(false);
		} else {
			// Jika mau ditutup, mulai animasi pop-out dulu
			setIsClosing(true);
			setTimeout(() => {
				setOpen(false);
				setIsClosing(false);
			}, 150); // 150ms = sesuai durasi animasi di CSS
		}
	};

	const handleLogout = async () => {
		handleToggle(false);
		setTimeout(async () => {
			await logout();
			navigate('/');
		}, 150);
	};

	if (!user) return null;

	const displayName = user.name || user.email?.split('@')[0] || 'User';
	const role = user.role || 'user';
	const isRecruiter = role === 'recruiter';

	const menuItems = [
		{
			icon: Users,
			label: 'Direktori Talenta',
			to: '/recruiter/candidates',
			iconBg: '#faf5ff',
			iconBorder: '#e9d5ff',
			iconColor: '#7e22ce',
			show: isRecruiter || role === 'admin',
		},
		{
			icon: Sparkles,
			label: 'Job Matching',
			to: '/recruiter/dashboard?mode=matching',
			iconBg: '#f0f9ff',
			iconBorder: '#bae6fd',
			iconColor: '#0284c7',
			show: isRecruiter,
		},
		{
			icon: Settings,
			label: 'Pengaturan Akun',
			to: '/settings',
			iconBg: '#f1f5f9',
			iconBorder: '#cbd5e1',
			iconColor: '#64748b',
			show: true,
		},
		{
			icon: Home,
			label: 'Beranda',
			to: '/',
			iconBg: '#f1f5f9',
			iconBorder: '#cbd5e1',
			iconColor: '#64748b',
			show: !isRecruiter,
		},
		{
			icon: Ticket,
			label: 'Tiket Saya',
			to: '/my-tickets',
			iconBg: '#fdf2f8',
			iconBorder: '#fbcfe8',
			iconColor: '#db2777',
			show: !isRecruiter,
		},
		{
			icon: GraduationCap,
			label: 'Progres Belajar',
			to: '/learning',
			iconBg: '#ede9fe',
			iconBorder: '#c4b5fd',
			iconColor: '#6c5ce7',
			show: !isRecruiter,
		},
		{
			icon: Trophy,
			label: 'Gamifikasi & Tier',
			to: '/gamification',
			iconBg: '#fef3c7',
			iconBorder: '#fde68a',
			iconColor: '#d97706',
			show: !isRecruiter,
		},
		{
			icon: Gift,
			label: 'Reward AI (Bandit)',
			to: '/rewards',
			iconBg: '#ecfdf5',
			iconBorder: '#a7f3d0',
			iconColor: '#059669',
			show: !isRecruiter,
		},
		{
			icon: Award,
			label: 'Portofolio & Sertifikat',
			to: '/my-portfolio',
			iconBg: '#eff6ff',
			iconBorder: '#bfdbfe',
			iconColor: '#2563eb',
			show: !isRecruiter,
		},
		{
			icon: ShieldCheck,
			label: 'Kelola Kredensial SBT',
			to: '/admin/credential-management',
			iconBg: '#fef2f2',
			iconBorder: '#fecaca',
			iconColor: '#dc2626',
			show: role === 'admin',
		},
		{
			icon: LayoutDashboard,
			label: 'Log Integrasi AI (SRL)',
			to: '/admin/integration-logs',
			iconBg: '#f8fafc',
			iconBorder: '#cbd5e1',
			iconColor: '#475569',
			show: role === 'admin',
		},
		{
			icon: LayoutDashboard,
			label: 'Kelola Event',
			to: '/organizer/dashboard',
			iconBg: '#f0f9ff',
			iconBorder: '#b9e7fe',
			iconColor: '#00699e',
			show: role === 'admin' || role === 'organizer',
		},
		{
			icon: Award,
			label: 'Pengajuan Organizer',
			to: '/apply-organizer',
			iconBg: '#f0fdf4',
			iconBorder: '#bbf7d0',
			iconColor: '#16a34a',
			show: !isRecruiter && role !== 'admin' && role !== 'organizer',
		},
		{
			icon: ShieldCheck,
			label: 'Pusat Admin',
			to: '/admin/dashboard',
			iconBg: '#fefce8',
			iconBorder: '#fde68a',
			iconColor: '#d97706',
			show: role === 'admin',
		},
	];

	return (
		<Dropdown show={open} onToggle={(isOpen) => setOpen(isOpen)} align="end">
			{/* Trigger */}
			<Dropdown.Toggle as={CustomToggle} isOpen={open} id="dropdown-profile">
				{!imgError ? (
					<img
						src={avatarUrl || userImg}
						// src={profile.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || 'User')}&background=random&color=fff&size=200`}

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

			{/* Panel Menu */}
			<Dropdown.Menu
				className="p-0 border-0 mt-2"
				style={{
					borderRadius: 7,
					shadowColor: 'none',
					backgroundColor: 'transparent',
					zIndex: 99999,
				}}
			>
				<div
					className={`shadow-sm pop-down ${isClosing ? 'pop-out' : 'pop-down'}`}
					style={{
						borderRadius: 7,
						overflow: 'hidden',
						border: '1.2px solid var(--border-md)',
						backgroundColor: '#fff',
					}}
				>
					{/* User Card Header */}
					{/* User Card Header */}
					<div
						onClick={() => {
							handleToggle(false); // Tutup dropdown
							navigate(isRecruiter ? '/settings' : `/profile/${user.id}`); // Sesuaikan dengan rute halaman profil/pengaturan
						}}
						className="d-flex align-items-center p-3 border-bottom"
						style={{
							gap: '11px',
							cursor: 'pointer', // Tambahkan kursor pointer agar terlihat bisa diklik
							transition: 'background-color 0.2s ease',
						}}
						onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
						onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
					>
						{!imgError ? (
							<img
								src={avatarUrl || userImg}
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
									fontSize: '14px',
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
									style={{ fontSize: '11px', color: 'var(--bahama-blue-700)' }}
								>
									{user.email}
								</div>
							)}
						</div>
					</div>

					{/* Menu Items */}
					<div className="p-2">
						{menuItems
							.filter((m) => m.show)
							.map((item) => {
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
												background: item.iconBg,
												border: `1.5px solid ${item.iconBorder}`,
											}}
										>
											<Icon
												size={14}
												color={item.iconColor}
												strokeWidth={2}
											/>
										</div>
										<span style={{ flex: 1 }}>{item.label}</span>
										<ChevronRight size={13} color="#cbd5e1" />
									</Dropdown.Item>
								);
							})}

						<Dropdown.Divider style={{ margin: '6px 0', opacity: 0.1 }} />

						{/* Logout Button */}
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
