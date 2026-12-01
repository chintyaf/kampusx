import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Button, Navbar, Nav, Offcanvas } from 'react-bootstrap';
import {
	Home,
	Compass,
	MonitorPlay,
	Trophy,
	Medal,
	Briefcase,
	Users,
	Heart,
	Ticket,
	Gift,
	LogIn,
	UserPlus,
	Menu,
	User,
	Settings,
	LayoutDashboard,
	Award,
	ShieldCheck,
	LogOut,
	GraduationCap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationDropdown from '../../components/NotificationDropdown';
import '../../assets/css/dashboard.css';
import LogoKampusX from '../../assets/images/logo/Logo_KampusX.svg';
import LogoTab from '../../assets/images/logo/Logo_Tab.png';
import userImg from '../../assets/images/user-placeholder.avif';
import ProfileDropdown from './Navbar/ProfileDropdown';

// === NAV CONFIG (single source of truth for desktop + mobile) ===
// desktop: false  -> hidden on desktop bar (still shown in mobile drawer)
// mobileLabel     -> optional different label in the drawer
const PUBLIC_LINKS = [
	{ to: '/', label: 'Home', icon: Home, end: true, desktop: false },
	{ to: '/explore-events', label: 'Eksplor Event', icon: Compass },
	{ to: '/explore-microlearning', label: 'Eksplor Kelas', icon: MonitorPlay },
	{ to: '/gamification', label: 'Gamifikasi', icon: Trophy },
	{ to: '/leaderboard', label: 'Leaderboard', icon: Medal },
	{ to: '/my-portfolio', label: 'Portofolio', icon: Briefcase },
	{
		to: '/recruiter/dashboard',
		label: 'Rekruter',
		mobileLabel: 'Portal Rekruter',
		icon: Users,
	},
	// { to: '/talents', label: 'Talent', mobileLabel: 'Direktori Talent', icon: Users },
];

const AUTH_LINKS = [
	{ to: '/bookmarks', label: 'Bookmark', icon: Heart },
	{ to: '/my-tickets', label: 'Tiket Saya', icon: Ticket },
	{ to: '/rewards', label: 'Reward', icon: Gift },
];

// === STYLING ===
const linkStyle = ({ isActive }) => ({
	fontSize: '12px',
	fontWeight: isActive ? 700 : 500,
	color: isActive ? 'var(--color-primary, #00699E)' : 'var(--color-text, #0f172a)',
	borderBottom: isActive ? '2px solid var(--color-primary, #00699E)' : '2px solid transparent',
	padding: '6px 4px',
	transition: 'all 0.2s ease',
	textDecoration: 'none',
});

const mobileLinkStyle = ({ isActive }) => ({
	fontSize: '15px',
	fontWeight: isActive ? 700 : 500,
	color: isActive ? 'var(--color-primary, #00699E)' : 'var(--color-text, #0f172a)',
	background: isActive ? 'var(--bahama-blue-50, #e6f2ff)' : 'transparent',
	borderRadius: '8px',
	padding: '10px 16px',
	display: 'flex',
	alignItems: 'center',
	gap: '12px',
	transition: 'all 0.2s ease',
	textDecoration: 'none',
});

const outlineBtnStyle = {
	fontSize: '12px',
	fontWeight: 600,
	background: '#fff',
	color: 'var(--color-text)',
	border: '1px solid var(--color-border)',
	borderRadius: 8,
};

const darkBtnStyle = {
	fontSize: '12px',
	fontWeight: 600,
	backgroundColor: 'var(--color-text)',
	border: 'none',
	borderRadius: 8,
};

const mobileAuthBtnLayout = {
	padding: '10px 0',
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	gap: 8,
};

const NavbarPublic = () => {
	// === AUTH STATE ===
	const { user, logout } = useAuth();
	const navigate = useNavigate();

	// === MOBILE MENU STATE ===
	const [showMobileMenu, setShowMobileMenu] = useState(false);
	const handleClose = () => setShowMobileMenu(false);
	const handleShow = () => setShowMobileMenu(true);

	const handleLogout = async () => {
		handleClose();
		await logout();
		navigate('/');
	};

	const isOrganizer = user?.role === 'admin' || user?.role === 'organizer';

	// Reusable mobile drawer link
	const MobileLink = ({ to, icon: Icon, label, end, iconClass }) => (
		<NavLink to={to} style={mobileLinkStyle} onClick={handleClose} end={end}>
			<Icon size={18} className={iconClass} />
			<span>{label}</span>
		</NavLink>
	);

	return (
		<Navbar expand="lg" className="bg-white border-bottom shadow-sm sticky-top py-2">
			<div className="w-100 d-flex align-items-center gap-3 px-3 px-md-4">
				{/* Brand Logo */}
				<Navbar.Brand as={Link} to="/" className="d-flex align-items-center me-0">
					<img src={LogoKampusX} alt="KampusX" style={{ width: '100px' }} />
				</Navbar.Brand>

				{/* Desktop Navigation Links */}
				<Nav className="d-none d-lg-flex gap-4 align-items-center ms-lg-3">
					{PUBLIC_LINKS.filter((l) => l.desktop !== false).map((l) => (
						<NavLink key={l.to} to={l.to} style={linkStyle} end={l.end}>
							{l.label}
						</NavLink>
					))}
					{user &&
						AUTH_LINKS.map((l) => (
							<NavLink key={l.to} to={l.to} style={linkStyle}>
								{l.label}
							</NavLink>
						))}
				</Nav>

				{/* Desktop Actions */}
				<div className="d-none d-lg-flex align-items-center gap-2 ms-auto">
					{!user ? (
						<>
							<Button
								as={Link}
								to="/register"
								variant="light"
								style={{ ...outlineBtnStyle, padding: '6px 16px' }}
							>
								Daftar
							</Button>
							<Button
								as={Link}
								to="/login"
								variant="dark"
								style={{ ...darkBtnStyle, padding: '6px 16px' }}
							>
								Masuk
							</Button>
						</>
					) : (
						<>
							<NotificationDropdown />
							<ProfileDropdown />
						</>
					)}
				</div>

				{/* Mobile Controls (Bell + Hamburger) */}
				<div className="d-flex d-lg-none align-items-center gap-2 ms-auto">
					{user && <NotificationDropdown />}
					<Button
						variant="light"
						onClick={handleShow}
						className="border-0 p-1"
						style={{ background: 'transparent' }}
						aria-label="Buka menu"
					>
						<Menu size={24} className="text-dark" />
					</Button>
				</div>
			</div>

			{/* Mobile Offcanvas Drawer */}
			<Offcanvas
				show={showMobileMenu}
				onHide={handleClose}
				placement="end"
				style={{ width: '280px' }}
			>
				<Offcanvas.Header closeButton className="border-bottom">
					<Offcanvas.Title>
						<img src={LogoTab} alt="KampusX" style={{ width: '50px' }} />
					</Offcanvas.Title>
				</Offcanvas.Header>
				<Offcanvas.Body
					className="d-flex flex-column justify-content-between p-3"
					style={{ overflowY: 'auto' }}
				>
					<div className="w-100">
						{/* Navigation Links */}
						<Nav className="flex-column gap-2">
							{PUBLIC_LINKS.map((l) => (
								<MobileLink
									key={l.to}
									to={l.to}
									icon={l.icon}
									label={l.mobileLabel || l.label}
									end={l.end}
								/>
							))}
							{user &&
								AUTH_LINKS.map((l) => (
									<MobileLink
										key={l.to}
										to={l.to}
										icon={l.icon}
										label={l.label}
									/>
								))}
						</Nav>

						{/* User Profile & Account Menu */}
						{user && (
							<div className="mt-4 pt-4 border-top">
								<div className="d-flex align-items-center gap-3 px-3 mb-3">
									<img
										src={userImg}
										alt={user.name}
										className="rounded-circle border"
										style={{
											width: '40px',
											height: '40px',
											objectFit: 'cover',
										}}
									/>
									<div style={{ minWidth: 0 }}>
										<div
											className="fw-bold text-truncate"
											style={{ fontSize: '12px', color: 'var(--color-text)' }}
										>
											{user.name || 'Member'}
										</div>
										<div
											className="text-muted text-truncate"
											style={{ fontSize: '11px' }}
										>
											{user.email || ''}
										</div>
									</div>
								</div>

								<Nav className="flex-column gap-1">
									<MobileLink
										to={`/profile/${user.id}`}
										icon={User}
										label="Profil Saya"
									/>
									<MobileLink
										to="/settings"
										icon={Settings}
										label="Pengaturan Akun"
									/>
									<MobileLink
										to="/learning"
										icon={GraduationCap}
										label="Learning Dashboard"
										iconClass="text-primary"
									/>

									{isOrganizer ? (
										<MobileLink
											to="/organizer/dashboard"
											icon={LayoutDashboard}
											label="Masuk Organizer"
											iconClass="text-primary"
										/>
									) : (
										<MobileLink
											to="/apply-organizer"
											icon={Award}
											label="Daftar Organizer"
											iconClass="text-success"
										/>
									)}

									{user.role === 'admin' && (
										<MobileLink
											to="/admin/dashboard"
											icon={ShieldCheck}
											label="Masuk Admin"
											iconClass="text-warning"
										/>
									)}

									<hr className="my-2 opacity-10" />

									<Button
										variant="link"
										onClick={handleLogout}
										className="d-flex align-items-center gap-3 px-3 py-2 text-danger text-decoration-none border-0 w-100 text-start bg-transparent"
										style={{ fontSize: '15px', fontWeight: 600 }}
									>
										<LogOut size={18} />
										<span>Logout</span>
									</Button>
								</Nav>
							</div>
						)}
					</div>

					{/* Guest Buttons at Bottom */}
					{!user && (
						<div className="d-flex flex-column gap-2 mt-4 w-100">
							<Button
								as={Link}
								to="/login"
								variant="dark"
								onClick={handleClose}
								style={{ ...darkBtnStyle, ...mobileAuthBtnLayout }}
							>
								<LogIn size={16} />
								<span>Masuk</span>
							</Button>
							<Button
								as={Link}
								to="/register"
								variant="light"
								onClick={handleClose}
								style={{ ...outlineBtnStyle, ...mobileAuthBtnLayout }}
							>
								<UserPlus size={16} />
								<span>Daftar</span>
							</Button>
						</div>
					)}
				</Offcanvas.Body>
			</Offcanvas>
		</Navbar>
	);
};

export default NavbarPublic;
