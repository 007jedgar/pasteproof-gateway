"""
Pasteproof + Anthropic Python SDK example

Run:
    ANTHROPIC_API_KEY=sk-ant-... python examples/python-sdk/main.py

With gateway running on localhost:8787
"""

import os
import anthropic

client = anthropic.Anthropic(
    api_key=os.environ["ANTHROPIC_API_KEY"],
    base_url=os.environ.get("ANTHROPIC_BASE_URL", "http://localhost:8787"),
)

sensitive_data = """
Analyze these support tickets and identify patterns:

Ticket #1001 — jane.doe@corp.com (cus_Rp7Xq2mT): repeated auth failures from 10.20.1.55
Ticket #1002 — bob.wilson@corp.com (cus_Lk3Wn9pQ): billing dispute, phone 212-555-0147
Ticket #1003 — jane.doe@corp.com (cus_Rp7Xq2mT): password reset requested
"""

print("Sending (PII will be tokenized before reaching Claude):")
print(sensitive_data)
print("─" * 60)

message = client.messages.create(
    model="claude-haiku-4-5-20251001",
    max_tokens=512,
    messages=[{"role": "user", "content": sensitive_data}],
)

print("Response (tokens rehydrated):")
print(message.content[0].text)
