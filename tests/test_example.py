"""
Unit tests that demonstrate concrete test-design techniques:
equivalence classes, boundary values, and negative validation cases.
"""

import pytest

from app.auth import validate_email, validate_password, validate_username


@pytest.mark.parametrize("username", [
    "admin",
    "user123",
    "_tester",
    "a_3",
    "A" * 20,
])
def test_username_validation_accepts_valid_equivalence_classes(username):
    assert validate_username(username) is True


@pytest.mark.parametrize("username", [
    "",
    "ab",
    "a" * 21,
    "123abc",
    "user@name",
    "user-name",
])
def test_username_validation_rejects_boundary_and_invalid_values(username):
    assert validate_username(username) is False


@pytest.mark.parametrize("password", [
    "Abc12345",
    "Abc1234567890123456",
    "A1bcdefg",
])
def test_password_validation_accepts_valid_equivalence_classes(password):
    assert validate_password(password) is True


@pytest.mark.parametrize("password", [
    "",
    "Abc1234",
    "Abc123456789012345678",
    "abcdefgh",
    "ABCDEFGH",
    "12345678",
    "Abcdefgh",
])
def test_password_validation_rejects_boundary_and_invalid_values(password):
    assert validate_password(password) is False


@pytest.mark.parametrize("email", [
    "tester@example.com",
    "qa.user+demo@example.co",
])
def test_email_validation_accepts_valid_addresses(email):
    assert validate_email(email) is True


@pytest.mark.parametrize("email", [
    "",
    "missing-at.example.com",
    "missing-domain@",
    "@missing-local.com",
    "space in@example.com",
])
def test_email_validation_rejects_invalid_addresses(email):
    assert validate_email(email) is False
