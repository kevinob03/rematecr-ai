-- Cuentas ficticias para iniciar sesión en la demostración local.
-- No incluye bienes ni datos del catálogo.
INSERT INTO users (id, name, email, password_hash, role_id) VALUES
  ('3586c397-3804-429b-ad86-97c237366f01', 'Comprador de demostración', 'comprador@example.test',
   '$2b$12$5/s3uCSbO2Q5Dwuh5WV9U.iqqktEX2uIP3QHoIwt1QfE9RoDUZt5.', 'buyer'),
  ('3586c397-3804-429b-ad86-97c237366f02', 'Segundo comprador de demostración', 'comprador2@example.test',
   '$2b$12$l1rzM9gmXBB6uHG2Tc7qcewjvRkn.mnT./6XV817FsdLvMmBsxXsW', 'buyer'),
  ('3586c397-3804-429b-ad86-97c237366f03', 'Administrador de demostración', 'admin@example.test',
   '$2b$12$xvo6dPqNXXD9EEV.k6m3zu90N6siNgQPbVpzVFdofSoUpxYFAxqBS', 'admin'),
  ('3586c397-3804-429b-ad86-97c237366f04', 'Auditor de demostración', 'auditor@example.test',
   '$2b$12$1ySKwxGr7F50XyMMpysmxe4Sj4Ipyv684GpXK4m8IuY/Eef.OZrfO', 'auditor')
ON CONFLICT (id) DO NOTHING;
