import React from 'react';
import { Outlet } from 'react-router-dom';
import NavbarPublic from './partials-dashboard/NavbarPublic.jsx';
import Footer from './partials-dashboard/Footer';

const MemberLayout = () => {
	return (
		<div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
			<NavbarPublic />
			<main style={{ flex: 1 }}>
				<Outlet />
			</main>
			<Footer />
		</div>
	);
};

export default MemberLayout;
