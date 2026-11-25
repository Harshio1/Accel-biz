"""KYC document storage in Azure Blob Storage (Azurite on a laptop).

The phone uploads straight to storage with a short-lived, write-only link, so photos never pass
through the API servers. The container is private. Blobs are grouped by case, so withdrawing
consent deletes every photo of that case in one call. On Azure the account also encrypts at rest
and a lifecycle rule deletes photos after the retention period.
"""
from datetime import timedelta

from .config import settings
from .db import utcnow


class BlobStore:
    def __init__(self) -> None:
        self.enabled = bool(settings.blob_connection_string)
        self._svc = None
        if self.enabled:
            from azure.storage.blob import BlobServiceClient  # imported only when used
            self._svc = BlobServiceClient.from_connection_string(settings.blob_connection_string)

    def ensure_container(self) -> None:
        if not self.enabled:
            return
        c = self._svc.get_container_client(settings.blob_container)
        if not c.exists():
            c.create_container()  # private: no public access

    def upload_url(self, blob_name: str) -> str:
        from azure.storage.blob import BlobSasPermissions, generate_blob_sas
        sas = generate_blob_sas(
            account_name=self._svc.account_name, container_name=settings.blob_container,
            blob_name=blob_name, account_key=self._svc.credential.account_key,
            permission=BlobSasPermissions(create=True, write=True),
            expiry=utcnow() + timedelta(minutes=settings.upload_link_minutes))
        base = (settings.blob_public_endpoint or self._svc.url).rstrip("/")
        return f"{base}/{settings.blob_container}/{blob_name}?{sas}"

    def delete_case(self, case_id: str) -> int:
        if not self.enabled:
            return 0
        c = self._svc.get_container_client(settings.blob_container)
        names = [b.name for b in c.list_blobs(name_starts_with=f"{case_id}/")]
        for n in names:
            c.delete_blob(n)
        return len(names)


store = BlobStore()
