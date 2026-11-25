"""Load the case pack's reference data (catalogue and mock registries) into the database once."""
import csv
from pathlib import Path

from sqlalchemy import func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import settings
from .models import GstinRecord, Product, UdyamRecord


def _rows(name: str) -> list[dict]:
    with open(Path(settings.data_dir) / name, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _int(v: str) -> int:
    return int(v) if v.strip() else 0


async def _empty(session: AsyncSession, model) -> bool:
    return (await session.scalar(select(func.count()).select_from(model))) == 0


async def seed_reference_data(session: AsyncSession) -> None:
    if await _empty(session, Product):
        await session.execute(insert(Product), [
            dict(product_id=r["product_id"], category=r["category"], name=r["product_name"],
                 description=r["description"], unit=r["unit"],
                 price_min=_int(r["price_min_inr_per_month"]), price_max=_int(r["price_max_inr_per_month"]),
                 setup_fee=_int(r["one_time_setup_inr"]), min_contract_months=_int(r["min_contract_months"]),
                 city_tiers=r["available_city_tiers"], min_employees=_int(r["min_employees"]),
                 min_sites=_int(r["min_sites"]), requires_gstin=r["requires_gstin"] == "Y",
                 requires_one_of=r["requires_one_of"], install_days=_int(r["typical_install_days"]),
                 segments=r["target_segments"])
            for r in _rows("product_catalogue.csv")])
    if await _empty(session, GstinRecord):
        await session.execute(insert(GstinRecord), [
            dict(gstin=r["gstin"], legal_name=r["legal_name"], trade_name=r["trade_name"],
                 constitution=r["constitution"], address=r["principal_place_of_business"],
                 state=r["state"], registration_date=r["registration_date"], status=r["status"])
            for r in _rows("mock_gstin_registry.csv")])
    if await _empty(session, UdyamRecord):
        await session.execute(insert(UdyamRecord), [
            dict(udyam_number=r["udyam_number"], enterprise_name=r["enterprise_name"],
                 enterprise_type=r["enterprise_type"], major_activity=r["major_activity"],
                 nic_description=r["nic_description"], state=r["state"], city=r["city"],
                 registration_date=r["date_of_registration"])
            for r in _rows("mock_udyam_registry.csv")])
    await session.commit()
