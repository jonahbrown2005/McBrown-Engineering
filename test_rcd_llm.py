import os
import sys

from openai import OpenAI


if __name__ == "__main__":
    client = OpenAI(
        api_key=os.environ["RCD_LLM_API_KEY"],
        base_url="https://llm.rcd.clemson.edu/v1",
        timeout=90,
        max_retries=0,
    )
    response = client.chat.completions.create(
        model="qwen3.8-27b-fp8",
        messages=[{
            "role": "user",
            "content": "Hello! Respond with a short confirmation that the API is working.",
        }],
        temperature=0.2,
    )
    sys.stdout.reconfigure(encoding='utf-8')
    print(response.choices[0].message.content)
