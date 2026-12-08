<?php
// Token issuance is deliberately disabled in this public demo.
http_response_code(410);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
echo json_encode(['error' => 'Token issuance is not available in this sample.']);
