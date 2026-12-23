from pathlib import Path
from typing import Optional
from langchain_community.document_loaders import TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from app.core.config import KB_DIR, FAISS_INDEX_PATH, GOOGLE_API_KEY

_vectorstore: Optional[FAISS] = None


def _get_embeddings():
    return GoogleGenerativeAIEmbeddings(
        model="models/gemini-embedding-001",
        google_api_key=GOOGLE_API_KEY,
    )


def get_vectorstore() -> FAISS:
    global _vectorstore
    if _vectorstore is not None:
        return _vectorstore

    embeddings = _get_embeddings()
    if Path(FAISS_INDEX_PATH).exists():
        _vectorstore = FAISS.load_local(
            str(FAISS_INDEX_PATH), embeddings, allow_dangerous_deserialization=True
        )
        return _vectorstore

    docs = []
    for path in Path(KB_DIR).glob("*.md"):
        loader = TextLoader(str(path), encoding="utf-8")
        loaded = loader.load()
        for d in loaded:
            d.metadata["source"] = path.name
        docs.extend(loaded)

    splitter = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=100)
    chunks = splitter.split_documents(docs)

    _vectorstore = FAISS.from_documents(chunks, embeddings)
    Path(FAISS_INDEX_PATH).mkdir(parents=True, exist_ok=True)
    _vectorstore.save_local(str(FAISS_INDEX_PATH))
    return _vectorstore


def answer_question(question: str) -> dict:
    if not GOOGLE_API_KEY:
        return {
            "answer": "GOOGLE_API_KEY is not configured. Add it to your .env file to enable the RAG assistant.",
            "sources": [],
            "sufficient_evidence": False,
        }

    vs = get_vectorstore()
    results = vs.similarity_search(question, k=3)
    if not results:
        return {
            "answer": "I could not find relevant documentation in the knowledge base to answer that question.",
            "sources": [],
            "sufficient_evidence": False,
        }

    context = "\n\n---\n\n".join(
        f"\n{doc.page_content}"
        for doc in results
    )

    prompt = f"""You are StockPulse Lite's retail analytics knowledge assistant.
Answer ONLY using the provided context. Do NOT invent dataset numbers or claim to calculate profit.
If the user asks for live dataset totals (like top products this quarter), tell them to use the Dashboard / Explore Data API views.
Keep your answer concise, clear, and cite the source filenames used.

Context:
{context}

Question: {question}
Answer:"""

    llm = ChatGoogleGenerativeAI(
        model="gemini-3.5-flash-lite",
        google_api_key=GOOGLE_API_KEY,
        temperature=0.2,
    )
    response = llm.invoke(prompt)

    sources = [
        {
            "source": doc.metadata.get("source", "unknown"),
            "snippet": doc.page_content[:240].strip(),
        }
        for doc in results
    ]

    content = response.content
    if isinstance(content, list):
        answer_text = "".join(
            block.get("text", "") if isinstance(block, dict) else str(block)
            for block in content
        ).strip()
    else:
        answer_text = str(content).strip()

    return {
        "answer": answer_text,
        "sources": sources,
        "sufficient_evidence": True,
    }