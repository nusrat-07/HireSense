
from utils.security import hash_password, verify_password
from utils.token import create_access_token, decode_access_token


print("\n===== PASSWORD SECURITY TEST =====")

# Test password
password = "HireSenseTest123"

# Generate password hash
hashed_password = hash_password(password)

print("Original password:", password)
print("Hashed password:", hashed_password)

# Verify correct password
correct = verify_password(
    password,
    hashed_password
)

print("Correct password verification:", correct)

# Verify wrong password
wrong = verify_password(
    "WrongPassword123",
    hashed_password
)

print("Wrong password verification:", wrong)


print("\n===== JWT TOKEN TEST =====")

# Sample user ID
user_id = 1

# Generate token
token = create_access_token(user_id)

print("JWT token generated:", bool(token))

# Verify valid token
decoded_user_id = decode_access_token(token)

print("Decoded user ID:", decoded_user_id)

# Verify invalid token
invalid_result = decode_access_token("invalid_token")

print("Invalid token result:", invalid_result)


# Check all test results
assert hashed_password != password
assert correct is True
assert wrong is False
assert decoded_user_id == user_id
assert invalid_result is None

print("\n===== ALL SECURITY TESTS PASSED =====")
