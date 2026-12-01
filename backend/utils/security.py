
from pwdlib import PasswordHash


# Initialize Argon2 password hashing
password_hash = PasswordHash.recommended()


# Hash password during registration
def hash_password(password: str) -> str:

    return password_hash.hash(password)


# Verify password during login
def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:

    return password_hash.verify(
        plain_password,
        hashed_password
    )
