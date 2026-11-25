"""Database tables.

Reference data (products, registries) is loaded from the case pack. Everything else is written
by the app and the console. No full GSTIN, Udyam or ID number is stored with a customer's
journey: those stay in the registry tables, which stand in for the government lookups.
"""
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base, utcnow


# ---------- reference data ----------
class Product(Base):
    __tablename__ = "products"
    product_id: Mapped[str] = mapped_column(String(8), primary_key=True)
    category: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(String(40))
    price_min: Mapped[int] = mapped_column(Integer)
    price_max: Mapped[int] = mapped_column(Integer)
    setup_fee: Mapped[int] = mapped_column(Integer)
    min_contract_months: Mapped[int] = mapped_column(Integer)
    city_tiers: Mapped[str] = mapped_column(String(10))
    min_employees: Mapped[int] = mapped_column(Integer)
    min_sites: Mapped[int] = mapped_column(Integer)
    requires_gstin: Mapped[bool] = mapped_column(Boolean)
    requires_one_of: Mapped[str] = mapped_column(String(80))
    install_days: Mapped[int] = mapped_column(Integer)
    segments: Mapped[str] = mapped_column(String(40))


class GstinRecord(Base):
    __tablename__ = "gstin_registry"
    gstin: Mapped[str] = mapped_column(String(15), primary_key=True)
    legal_name: Mapped[str] = mapped_column(String(160))
    trade_name: Mapped[str] = mapped_column(String(160))
    constitution: Mapped[str] = mapped_column(String(60))
    address: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(String(40))
    registration_date: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20))


class UdyamRecord(Base):
    __tablename__ = "udyam_registry"
    udyam_number: Mapped[str] = mapped_column(String(24), primary_key=True)
    enterprise_name: Mapped[str] = mapped_column(String(160))
    enterprise_type: Mapped[str] = mapped_column(String(20))
    major_activity: Mapped[str] = mapped_column(String(40))
    nic_description: Mapped[str] = mapped_column(String(120))
    state: Mapped[str] = mapped_column(String(40))
    city: Mapped[str] = mapped_column(String(60))
    registration_date: Mapped[str] = mapped_column(String(10))


# ---------- journeys ----------
class Lead(Base):
    """One row per business journey (case). Stage moves forward as events arrive."""
    __tablename__ = "leads"
    case_id: Mapped[str] = mapped_column(String(40), primary_key=True)
    business: Mapped[str | None] = mapped_column(String(160))
    city: Mapped[str | None] = mapped_column(String(60))
    staff: Mapped[int | None] = mapped_column(Integer)
    lead_score: Mapped[float | None] = mapped_column(Float)
    lead_tier: Mapped[str | None] = mapped_column(String(10))
    stage: Mapped[str] = mapped_column(String(20), default="started")
    first_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Event(Base):
    """The journey event log, shared by the app and the console. Same shape as the app's events."""
    __tablename__ = "events"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    case_id: Mapped[str] = mapped_column(String(40), index=True, default="")
    session_id: Mapped[str] = mapped_column(String(40), default="")
    type: Mapped[str] = mapped_column(String(40), index=True)
    lang: Mapped[str] = mapped_column(String(20), default="")
    advisor_mode: Mapped[str] = mapped_column(String(20), default="")
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Consent(Base):
    """DPDP consent record: what was agreed, for which purpose, under which notice, when."""
    __tablename__ = "consents"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    case_id: Mapped[str] = mapped_column(String(40), index=True)
    action: Mapped[str] = mapped_column(String(12))  # given | withdrawn
    purpose: Mapped[str] = mapped_column(Text, default="")
    notice_version: Mapped[str] = mapped_column(String(12), default="")
    language: Mapped[str] = mapped_column(String(20), default="")
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tracking_token: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    case_id: Mapped[str] = mapped_column(String(40), index=True)
    bundle: Mapped[str] = mapped_column(String(60))
    monthly_price: Mapped[int] = mapped_column(Integer)
    install_slot: Mapped[str | None] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20))
    history: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Document(Base):
    """Where a KYC photo is stored. Deleted with the photo when consent is withdrawn."""
    __tablename__ = "documents"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    case_id: Mapped[str] = mapped_column(String(40), index=True)
    doc_type: Mapped[str] = mapped_column(String(10))
    blob_name: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
