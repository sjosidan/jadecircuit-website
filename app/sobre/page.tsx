import { Product, meta } from "./product";
export const metadata = meta(false);
export default function Page() { return <Product zh={false} />; }
