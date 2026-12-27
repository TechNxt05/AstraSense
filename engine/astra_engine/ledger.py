"""Append-only prediction ledger.

A round is written once and never edited. Its SHA-256 goes into a hash chain, so changing any old
round breaks every later link. Publishing the chain (git history + OpenTimestamps) is what proves
a prediction existed before its answer did.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from .config import LEDGER, SCHEMA

GENESIS = "0" * 64


def canonical(obj) -> bytes:
    return (json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False) + "\n").encode("utf-8")


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def link(prev: str, file_hash: str, round_id: str) -> str:
    return sha(f"{prev}\n{file_hash}\n{round_id}".encode())


def iso(t: datetime) -> str:
    return t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


class Ledger:
    def __init__(self, root: Path = LEDGER):
        self.root = root
        self.chain_file = root / "chain.jsonl"
        self.outcome_file = root / "outcomes.jsonl"
        self._cache: dict[str, dict] = {}

    @staticmethod
    def _lines(path: Path) -> list[dict]:
        if not path.exists():
            return []
        return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]

    def chain(self) -> list[dict]:
        return self._lines(self.chain_file)

    def outcomes(self) -> list[dict]:
        return self._lines(self.outcome_file)

    def round(self, round_id: str) -> dict:
        if round_id not in self._cache:
            day, stream = round_id[:10], round_id[11:]
            self._cache[round_id] = json.loads((self.root / "rounds" / day / f"{stream}.json").read_text(encoding="utf-8"))
        return self._cache[round_id]

    def round_ids(self, stream: str) -> list[str]:
        return [e["round_id"] for e in self.chain() if e["round_id"][11:] == stream]

    def seal(self, stream: str, now: datetime, body: dict) -> str | None:
        """Write a round and chain it. Returns None if today's round already exists."""
        round_id = f"{now:%Y-%m-%d}-{stream}"
        chain = self.chain()
        if any(e["round_id"] == round_id for e in chain):
            return None
        rel = f"rounds/{now:%Y-%m-%d}/{stream}.json"
        path = self.root / rel
        # A leftover file without a chain entry is a crashed run: it was never sealed, so replace it.
        data = canonical({**body, "schema": SCHEMA, "round_id": round_id, "stream": stream, "issued_at": iso(now)})
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        prev = chain[-1]["entry"] if chain else GENESIS
        digest = sha(data)
        entry = {"seq": len(chain) + 1, "round_id": round_id, "file": rel, "sha256": digest,
                 "n": len(body["predictions"]), "sealed_at": iso(now), "prev": prev, "entry": link(prev, digest, round_id)}
        with self.chain_file.open("ab") as f:
            f.write(canonical(entry))
        return round_id

    def record(self, rows: list[dict]) -> None:
        if not rows:
            return
        self.root.mkdir(parents=True, exist_ok=True)
        with self.outcome_file.open("ab") as f:
            for r in rows:
                f.write(canonical(r))

    def verify(self) -> list[str]:
        """Return a list of problems. Empty means every sealed byte is intact."""
        problems, prev = [], GENESIS
        for i, e in enumerate(self.chain(), 1):
            path = self.root / e["file"]
            digest = sha(path.read_bytes()) if path.exists() else "missing"
            if digest != e["sha256"]:
                problems.append(f"{e['round_id']}: file does not match its sealed hash")
            if e["seq"] != i or e["prev"] != prev or e["entry"] != link(e["prev"], e["sha256"], e["round_id"]):
                problems.append(f"{e['round_id']}: chain link broken")
            prev = e["entry"]
        return problems
