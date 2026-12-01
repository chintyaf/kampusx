import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LockKeyhole, Mail, ArrowRight, Eye, EyeOff } from 'lucide-react';

import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import LogoKampusX from '@/assets/images/logo/Logo_KampusX.svg';

const SignIn = () => {
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [errorMsg, setErrorMsg] = useState('');
	const [loading, setLoading] = useState(false);

	const navigate = useNavigate();
	const location = useLocation();
	const { login } = useAuth();

	const searchParams = new URLSearchParams(location.search);
	const returnTo = searchParams.get('return_to');
	const from = returnTo || location.state?.from || '/';

	const handleLogin = async (e) => {
		e.preventDefault();
		setErrorMsg('');
		setLoading(true);

		try {
			const response = await api.post(
				'/login',
				{ email, password },
				{
					headers: { Accept: 'application/json' },
				},
			);

			login(response.data.access_token, response.data.data);
			navigate(from, { replace: true });
		} catch (error) {
			if (error.response?.status === 422) {
				const errors = error.response.data.errors;
				const firstError = Object.values(errors || {}).flat()[0];

				setErrorMsg(firstError || 'Invalid credentials.');
			} else if (error.response?.data?.message) {
				setErrorMsg(error.response.data.message);
			} else {
				setErrorMsg('Unable to connect to the server. Please try again.');
			}
		} finally {
			setLoading(false);
		}
	};

	const inputStyle = {
		border: '1px solid var(--color-border)',
		borderRadius: '10px',
		padding: '12px 14px 12px 42px',
		fontSize: '14px',
		backgroundColor: '#fff',
		color: 'var(--color-text)',
	};

	const iconStyle = {
		position: 'absolute',
		top: '50%',
		left: '14px',
		transform: 'translateY(-50%)',
		color: 'var(--color-secondary)',
		pointerEvents: 'none',
	};

	return (
		<Container
			fluid
			className="min-vh-100 d-flex align-items-center justify-content-center py-5"
			style={{
				backgroundColor: 'var(--color-bg)',
				fontFamily: 'var(--font)',
			}}
		>
			<Row className="w-100 justify-content-center">
				<Col xs={12} sm={10} md={7} lg={5} xl={4}>
					{/* Logo */}
					<div className="text-center mb-4">
						<Link to="/" className="d-inline-block mb-4">
							<img
								src={LogoKampusX}
								alt="KampusX"
								style={{
									height: '30px',
									width: 'auto',
									objectFit: 'contain',
								}}
							/>
						</Link>

						<h3
							className="fw-bold mb-2"
							style={{
								color: 'var(--color-text)',
								fontSize: '24px',
								letterSpacing: '-0.5px',
							}}
						>
							Welcome Back
						</h3>

						<p
							className="mb-0"
							style={{
								fontSize: '14px',
								color: 'var(--color-secondary)',
							}}
						>
							Sign in to continue to Student Hub Space.
						</p>
					</div>

					{/* Login Card */}
					<Card
						className="border-0"
						style={{
							borderRadius: '18px',
							backgroundColor: '#fff',
							boxShadow: '0 8px 35px rgba(15, 23, 42, 0.06)',
						}}
					>
						<Card.Body className="p-4 p-md-5">
							<div className="mb-4">
								<h5 className="fw-bold mb-1" style={{ color: 'var(--color-text)' }}>
									Sign in to your account
								</h5>

								<p
									className="mb-0"
									style={{
										fontSize: '13px',
										color: 'var(--color-secondary)',
									}}
								>
									Enter your credentials to access your account.
								</p>
							</div>

							{/* Error Message */}
							{errorMsg && (
								<Alert
									variant="danger"
									dismissible
									onClose={() => setErrorMsg('')}
									className="mb-4"
									style={{
										fontSize: '13px',
										borderRadius: '10px',
									}}
								>
									{errorMsg}
								</Alert>
							)}

							<Form onSubmit={handleLogin}>
								{/* Email */}
								<Form.Group className="mb-3" controlId="formEmail">
									<Form.Label
										className="fw-semibold mb-2"
										style={{
											fontSize: '13px',
											color: 'var(--color-text)',
										}}
									>
										Email Address
									</Form.Label>

									<div className="position-relative">
										<Mail size={17} style={iconStyle} />

										<Form.Control
											type="email"
											placeholder="name@example.com"
											value={email}
											onChange={(e) => setEmail(e.target.value)}
											autoComplete="email"
											required
											className="shadow-none"
											style={inputStyle}
										/>
									</div>
								</Form.Group>

								{/* Password */}
								<Form.Group className="mb-2" controlId="formPassword">
									<Form.Label
										className="fw-semibold mb-2"
										style={{
											fontSize: '13px',
											color: 'var(--color-text)',
										}}
									>
										Password
									</Form.Label>

									<div className="position-relative">
										<LockKeyhole size={17} style={iconStyle} />

										<Form.Control
											type={showPassword ? 'text' : 'password'}
											placeholder="Enter your password"
											value={password}
											onChange={(e) => setPassword(e.target.value)}
											autoComplete="current-password"
											required
											className="shadow-none"
											style={{
												...inputStyle,
												paddingRight: '44px',
											}}
										/>

										<button
											type="button"
											onClick={() => setShowPassword(!showPassword)}
											aria-label={
												showPassword ? 'Hide password' : 'Show password'
											}
											className="position-absolute top-50 end-0 translate-middle-y border-0 bg-transparent d-flex align-items-center justify-content-center"
											style={{
												width: '42px',
												height: '100%',
												color: 'var(--color-secondary)',
											}}
										>
											{showPassword ? (
												<EyeOff size={17} />
											) : (
												<Eye size={17} />
											)}
										</button>
									</div>
								</Form.Group>

								{/* Forgot Password */}
								<div className="d-flex justify-content-end mb-4">
									<Link
										to="/forgot-password"
										className="text-decoration-none fw-semibold"
										style={{
											fontSize: '12px',
											color: 'var(--color-primary)',
										}}
									>
										Forgot password?
									</Link>
								</div>

								{/* Submit */}
								<Button
									type="submit"
									disabled={loading}
									className="w-100 d-flex align-items-center justify-content-center gap-2 border-0 fw-semibold"
									style={{
										backgroundColor: 'var(--color-primary)',
										borderRadius: '10px',
										padding: '12px',
										fontSize: '14px',
										minHeight: '46px',
									}}
								>
									{loading ? (
										<>
											<Spinner size="sm" animation="border" />
											Signing in...
										</>
									) : (
										<>
											Sign In
											<ArrowRight size={17} />
										</>
									)}
								</Button>
							</Form>

							{/* Register Link */}
							<div
								className="text-center mt-4 pt-3"
								style={{
									borderTop: '1px solid var(--color-border)',
								}}
							>
								<span
									style={{
										fontSize: '13px',
										color: 'var(--color-secondary)',
									}}
								>
									Don't have an account?{' '}
								</span>

								<Link
									to="/register"
									className="text-decoration-none fw-bold"
									style={{
										fontSize: '13px',
										color: 'var(--color-primary)',
									}}
								>
									Create account
								</Link>
							</div>
						</Card.Body>
					</Card>

					{/* Footer */}
					<div className="text-center mt-4">
						<p
							className="mb-1"
							style={{
								fontSize: '11px',
								color: 'var(--color-secondary)',
							}}
						>
							Student Hub Space
						</p>

						<p
							className="mb-0"
							style={{
								fontSize: '11px',
								color: 'var(--color-secondary)',
								opacity: 0.7,
							}}
						>
							© {new Date().getFullYear()} KampusX. All rights reserved.
						</p>
					</div>
				</Col>
			</Row>
		</Container>
	);
};

export default SignIn;
