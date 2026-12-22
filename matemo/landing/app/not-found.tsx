import Link from "next/link";
import { copy } from "@/copy";
import { Header } from "@/components/Header";
import { RecheckOnce } from "@/components/RecheckOnce";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="doc missing">
        <h1 className="lettered">{copy.notFound.title}</h1>
        <Link href="/" className="more">
          {copy.notFound.home}
          <span aria-hidden="true"> →</span>
        </Link>
      </main>
      <RecheckOnce />
    </>
  );
}
