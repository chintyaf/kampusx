import React, { useState } from 'react';
import { Form, Button, Alert } from 'react-bootstrap';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Facebook, Twitter, Github } from 'lucide-react';
// import axios from 'axios';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const DEFAULT_ROUTE_BY_ROLE = {
	recruiter: '/recruiter/candidates',
};

const isInternalRouteAllowedForRole = (path, role) => {
	if (typeof path !== 'string') return false;
	const trimmed = path.trim();
	// Hanya izinkan path internal yang dimulai '/' dan bukan protocol-relative '//'
	if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;

	const pathname = trimmed.split('?')[0].split('#')[0];

	if (pathname.startsWith('/recruiter')) {
		return role === 'recruiter' || role === 'admin';
	}
	if (pathname.startsWith('/admin')) {
		return role === 'admin';
	}
	if (pathname.startsWith('/organizer')) {
		return role === 'organizer' || role === 'admin';
	}

	// Recruiter tidak diarahkan ke dashboard/fitur khusus mahasiswa via return_to
	if (role === 'recruiter') {
		const studentOnlyPrefixes = [
			'/apply-organizer',
			'/my-tickets',
			'/bookmarks',
			'/gamification',
			'/rewards',
			'/reward-catalog',
			'/my-portfolio',
			'/certificates',
			'/learning',
			'/member',
		];
		if (pathname === '/' || studentOnlyPrefixes.some((p) => pathname.startsWith(p))) {
			return false;
		}
	}

	return true;
};

const resolvePostLoginRoute = (userData, returnTo, stateFrom) => {
	const role = userData?.role || 'participant';
	const defaultRoute = DEFAULT_ROUTE_BY_ROLE[role] || '/';
	const candidate = returnTo || stateFrom;

	if (candidate && isInternalRouteAllowedForRole(candidate, role)) {
		return candidate;
	}

	return defaultRoute;
};

const SignIn = () => {
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [errorMsg, setErrorMsg] = useState('');
	const [loading, setLoading] = useState(false);

	const navigate = useNavigate();
	const location = useLocation();
	const { login } = useAuth();

	const searchParams = new URLSearchParams(location.search);
	const returnTo = searchParams.get('return_to');
	const stateFrom = location.state?.from;

	const handleLogin = async (e) => {
		e.preventDefault();
		setErrorMsg('');
		setLoading(true);
		try {
			const response = await api.post(
				'/login',
				{
					email: email,
					password: password,
				},
				{
					headers: { Accept: 'application/json' },
				},
			);

			const userData = response.data.data;
			login(response.data.access_token, userData);

			const targetRoute = resolvePostLoginRoute(userData, returnTo, stateFrom);
			navigate(targetRoute, { replace: true });
		} catch (error) {
			if (error.response && error.response.status === 422) {
				// Laravel validation errors are under error.response.data.errors
				const errors = error.response.data.errors;
				// Get the first error message from any field
				const firstError = Object.values(errors).flat()[0] || 'Invalid credentials.';
				setErrorMsg(firstError);
			} else if (error.response && error.response.data.message) {
				setErrorMsg(error.response.data.message);
			} else {
				setErrorMsg('Terjadi kesalahan pada server.');
			}
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="w-100 mt-5 pt-5" style={{ maxWidth: '400px' }}>
			<div className="text-center mb-4">
				<h3 className="fw-bold" style={{ color: 'var(--color-text)' }}>
					Enter your info to sign in
				</h3>
				<p className="text-muted" style={{ fontSize: 'var(--font-sm)' }}>
					or{' '}
					<Link
						to="/register"
						className="text-decoration-none fw-semibold"
						style={{ color: 'var(--color-primary)' }}>
						get started with a new account
					</Link>
				</p>
			</div>

			{/* Tampilkan pesan error jika ada */}
			{errorMsg && <Alert variant="danger">{errorMsg}</Alert>}

			<Form onSubmit={handleLogin}>
				<Form.Group className="mb-3" controlId="formEmail">
					<Form.Label
						className="fw-semibold"
						style={{
							fontSize: 'var(--font-sm)',
							color: 'var(--color-text)',
						}}>
						Email / Phone Number
					</Form.Label>
					<Form.Control
						type="email"
						placeholder="johndoe@gmail.com"
						className="py-2 shadow-none"
						style={{ borderColor: 'var(--color-border)' }}
						value={email} // Hubungkan dengan state
						onChange={(e) => setEmail(e.target.value)} // Update state saat diketik
						required
					/>
				</Form.Group>

				<Form.Group className="mb-2" controlId="formPassword">
					<Form.Label
						className="fw-semibold"
						style={{
							fontSize: 'var(--font-sm)',
							color: 'var(--color-text)',
						}}>
						Password
					</Form.Label>
					<Form.Control
						type="password"
						placeholder="******"
						className="py-2 shadow-none"
						style={{ borderColor: 'var(--color-border)' }}
						value={password} // Hubungkan dengan state
						onChange={(e) => setPassword(e.target.value)} // Update state saat diketik
						required
					/>
				</Form.Group>

				{/* <Form>
                <Form.Group className="mb-3" controlId="formEmail">
                    <Form.Label className="fw-semibold" style={{ fontSize: 'var(--font-sm)', color: 'var(--color-text)' }}>Email / Phone Number</Form.Label>
                    <Form.Control
                        type="email"
                        placeholder="johndoe@gmail.com"
                        className="py-2 shadow-none"
                        style={{ borderColor: 'var(--color-border)' }}
                    />
                </Form.Group>

                <Form.Group className="mb-2" controlId="formPassword">
                    <Form.Label className="fw-semibold" style={{ fontSize: 'var(--font-sm)', color: 'var(--color-text)' }}>Password</Form.Label>
                    <Form.Control
                        type="password"
                        placeholder="******"
                        className="py-2 shadow-none"
                        style={{ borderColor: 'var(--color-border)' }}
                    />
                </Form.Group> */}

				<div className="text-end mb-4">
					<Link
						to="/forgot-password"
						className="text-decoration-none"
						style={{
							fontSize: 'var(--font-xs)',
							color: 'var(--color-secondary)',
						}}>
						Lupa Password?
					</Link>
				</div>

				<button
					disabled={loading}
					type="submit"
					className="btn-primary w-100 py-2 fw-semibold border-0 text-center"
					style={{ backgroundColor: 'var(--color-primary)' }}>
					Login
				</button>
			</Form>

			<div className="d-flex align-items-center my-4">
				<hr className="flex-grow-1" style={{ borderColor: 'var(--color-border)' }} />
				<span
					className="mx-3"
					style={{
						fontSize: 'var(--font-xs)',
						color: 'var(--color-secondary)',
					}}>
					metode lain
				</span>
				<hr className="flex-grow-1" style={{ borderColor: 'var(--color-border)' }} />
			</div>

			<div className="d-flex justify-content-center gap-3 mb-4">
				<Button
					variant="light"
					className="rounded-circle d-flex align-items-center justify-content-center p-2 border"
					style={{
						width: '45px',
						height: '45px',
						borderColor: 'var(--color-border)',
					}}>
					<Facebook size={20} style={{ color: 'var(--color-secondary)' }} />
				</Button>
				<Button
					variant="light"
					className="rounded-circle d-flex align-items-center justify-content-center p-2 border"
					style={{
						width: '45px',
						height: '45px',
						borderColor: 'var(--color-border)',
					}}>
					<Twitter size={20} style={{ color: 'var(--color-secondary)' }} />
				</Button>
				<Button
					variant="light"
					className="rounded-circle d-flex align-items-center justify-content-center p-2 border"
					style={{
						width: '45px',
						height: '45px',
						borderColor: 'var(--color-border)',
					}}>
					<Github size={20} style={{ color: 'var(--color-secondary)' }} />
				</Button>
			</div>

			<div className="text-center">
				<Link
					to="/register"
					className="text-decoration-none"
					style={{
						fontSize: 'var(--font-sm)',
						color: 'var(--color-secondary)',
					}}>
					belum punya akun?
				</Link>
			</div>
		</div>
	);
};

export default SignIn;
