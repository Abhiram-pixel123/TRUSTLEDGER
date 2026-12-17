def format_evidence(items: list[str]) -> str:
    return "\n".join(f"- {item.strip()}" for item in items if item.strip())
