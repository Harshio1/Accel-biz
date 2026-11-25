"""Product catalogue and the GSTIN / Udyam lookups (mock registries from the case pack).

The lookups have the same shape a licensed GST provider or the Udyam service would return,
so production swaps the data source, not the app.
"""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_session
from ..gstin import checksum_ok, format_ok
from ..models import GstinRecord, Product, UdyamRecord

router = APIRouter(tags=["reference"])


@router.get("/catalogue")
async def catalogue(session: AsyncSession = Depends(get_session)):
    rows = (await session.scalars(select(Product).order_by(Product.product_id))).all()
    return [{"productId": p.product_id, "category": p.category, "name": p.name, "description": p.description,
             "unit": p.unit, "priceMin": p.price_min, "priceMax": p.price_max, "setupFee": p.setup_fee,
             "minContractMonths": p.min_contract_months,
             "cityTiers": [int(t) for t in p.city_tiers.split(";") if t],
             "minEmployees": p.min_employees, "minSites": p.min_sites, "requiresGstin": p.requires_gstin,
             "requiresOneOf": [x for x in p.requires_one_of.split("|") if x],
             "installDays": p.install_days, "segments": [s for s in p.segments.split(";") if s]} for p in rows]


@router.get("/kyc/gstin/{gstin}")
async def gstin_lookup(gstin: str, session: AsyncSession = Depends(get_session)):
    g = gstin.strip().upper()
    rec = await session.get(GstinRecord, g) if format_ok(g) else None
    return {"formatOk": format_ok(g), "checksumOk": checksum_ok(g), "found": rec is not None,
            "active": bool(rec and rec.status == "Active"),
            **({"legalName": rec.legal_name, "tradeName": rec.trade_name, "status": rec.status,
                "state": rec.state, "registrationDate": rec.registration_date} if rec else {})}


@router.get("/kyc/udyam/{number}")
async def udyam_lookup(number: str, session: AsyncSession = Depends(get_session)):
    n = number.strip().upper()
    rec = await session.get(UdyamRecord, n)
    return {"found": rec is not None,
            **({"enterpriseName": rec.enterprise_name, "enterpriseType": rec.enterprise_type,
                "majorActivity": rec.major_activity, "state": rec.state, "city": rec.city,
                "registrationDate": rec.registration_date} if rec else {})}
