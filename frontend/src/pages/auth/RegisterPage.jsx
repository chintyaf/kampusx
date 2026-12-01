import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { UserRound, Mail, LockKeyhole, ArrowRight, Eye, EyeOff } from 'lucide-react';

import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import LogoKampusX from '@/assets/images/logo/Logo_KampusX.svg';

const SignUp = () => {
	const [name, setName] = useState('');
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [errorMsg, setErrorMsg] = useState('');
	const [loading, setLoading] = useState(false);

	const navigate = useNavigate();
	const { login } = useAuth();

	const handleRegister = async (e) => {
		e.preventDefault();
		setErrorMsg('');
		setLoading(true);

		try {
			const response = await api.post(
				'/register',
				{
					name,
					email,
					password,
				},
				{
					headers: { Accept: 'application/json' },
				},
			);

			login(response.data.access_token, response.data.data);

			navigate('/personalization', { replace: true });
		} catch (error) {
			if (error.response?.status === 422) {
				const errors = error.response.data.errors;
				const firstError = Object.values(errors || {}).flat()[0];

				setErrorMsg(firstError || 'Please check your registration details.');
			} else if (error.response?.data?.message) {
				setErrorMsg(error.response.data.message);
			} else {
				setErrorMsg('Unable to complete registration. Please try again.');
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
					{/* Logo & Heading */}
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
							Create an Account
						</h3>

						<p
							className="mb-0"
							style={{
								fontSize: '14px',
								color: 'var(--color-secondary)',
							}}
						>
							Get started with your Student Hub Space account.
						</p>
					</div>

					{/* Registration Card */}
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
									Sign up to get started
								</h5>

								<p
									className="mb-0"
									style={{
										fontSize: '13px',
										color: 'var(--color-secondary)',
									}}
								>
									Fill in your details to create your account.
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

							<Form onSubmit={handleRegister}>
								{/* Full Name */}
								<Form.Group className="mb-3" controlId="formName">
									<Form.Label
										className="fw-semibold mb-2"
										style={{
											fontSize: '13px',
											color: 'var(--color-text)',
										}}
									>
										Full Name
									</Form.Label>

									<div className="position-relative">
										<UserRound size={17} style={iconStyle} />

										<Form.Control
											type="text"
											placeholder="Enter your full name"
											value={name}
											onChange={(e) => setName(e.target.value)}
											autoComplete="name"
											required
											className="shadow-none"
											style={inputStyle}
										/>
									</div>
								</Form.Group>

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
								<Form.Group className="mb-4" controlId="formPassword">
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
											placeholder="Create a password"
											value={password}
											onChange={(e) => setPassword(e.target.value)}
											autoComplete="new-password"
											required
											minLength={8}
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

									<Form.Text
										style={{
											fontSize: '11px',
											color: 'var(--color-secondary)',
										}}
									>
										Use at least 8 characters for your password.
									</Form.Text>
								</Form.Group>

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
											Creating account...
										</>
									) : (
										<>
											Create Account
											<ArrowRight size={17} />
										</>
									)}
								</Button>
							</Form>

							{/* Login Link */}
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
									Already have an account?{' '}
								</span>

								<Link
									to="/login"
									className="text-decoration-none fw-bold"
									style={{
										fontSize: '13px',
										color: 'var(--color-primary)',
									}}
								>
									Sign In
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

export default SignUp;
