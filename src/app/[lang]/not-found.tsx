import Link from "next/link";

/** Shown for unknown paths inside a locale; the copy stays neutral because params are not available here. */
export default function NotFound() {
  return (
    <section className="section">
      <div className="wrap page-head">
        <h1 className="page-title">404</h1>
        <p>Aquesta pàgina no existeix · Esta página no existe · This page does not exist · Diese Seite existiert nicht.</p>
        <p style={{ marginTop: 24 }}><Link className="btn solid" href="/">Club Velers Collserola</Link></p>
      </div>
    </section>
  );
}
