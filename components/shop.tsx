"use client";

import { useState } from "react";
import { CheckCircle2, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { AppDrawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { money, products } from "@/lib/data";
import { useFitness, useMemberData } from "@/lib/store";

const filters = ["All products", "Accessories", "Nutrition", "Equipment"];

export function ShopPage() {
  const [filter, setFilter] = useState(filters[0]);
  const [cartOpen, setCartOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const { cart, orders } = useMemberData();
  const changeQuantity = useFitness((state) => state.changeQuantity);
  const checkout = useFitness((state) => state.checkout);
  const items = products.filter((product) => cart[product.id] > 0);
  const count = items.reduce((sum, item) => sum + cart[item.id], 0);
  const total = items.reduce((sum, item) => sum + item.price * cart[item.id], 0);

  return (
    <>
      <div className="page-intro page-intro-row">
        <div><div className="section-kicker"><ShoppingBag size={15} /> TRAINING ESSENTIALS</div><h1>Shop<span>.</span></h1><p>Gear and nutrition for your gym routine.</p></div>
        <Button variant="dark" onClick={() => { setConfirmed(false); setCartOpen(true); }}><ShoppingBag size={18} /> Bag <span className="bag-count">{count}</span></Button>
      </div>
      <div className="filter-row" aria-label="Filter products">{filters.map((name) => <button key={name} type="button" className={filter === name ? "filter-active" : ""} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div>
      <div className="product-grid">
        {products.filter((product) => filter === filters[0] || filter === product.category).map((product) => (
          <article className="product-card" key={product.id}>
            <div className={`product-image product-${product.tone}`}><img src={product.image} alt={product.name} /><span>{product.category}</span></div>
            <div className="product-content">
              <h2>{product.name}</h2><p>{product.detail}</p>
              <div><strong>{money.format(product.price)}</strong><Button variant="outline" onClick={() => { changeQuantity(product.id, 1); toast.success(`${product.name} added to bag`); }}><Plus size={16} /> Add to bag</Button></div>
            </div>
          </article>
        ))}
      </div>
      {orders.length > 0 && <section className="surface-panel order-history"><h2>Recent orders</h2>{orders.map((order) => <div className="order-line" key={order.id}><div><strong>{order.items.map((item) => item.quantity + " × " + item.name).join(", ")}</strong><small>{order.date} · Demo order</small></div><b>{money.format(order.total)}</b></div>)}</section>}
      <AppDrawer open={cartOpen} onOpenChange={setCartOpen} title={confirmed ? "Order placed" : "Your bag"} description={confirmed ? "Your demo order is complete." : "Review your items before demo checkout."}>
        {confirmed ? <div className="order-complete"><CheckCircle2 size={42} /><p>No payment was collected.</p><Button className="full-button" onClick={() => setCartOpen(false)}>Continue shopping</Button></div>
          : items.length ? <>
            <div className="cart-list">{items.map((product) => <div className="cart-row" key={product.id}>
              <img src={product.image} alt="" />
              <div className="cart-copy"><strong>{product.name}</strong><small>{money.format(product.price)}</small></div>
              <div className="quantity-control">
                <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => changeQuantity(product.id, -1)}><Minus size={15} /></button>
                <span>{cart[product.id]}</span>
                <button type="button" aria-label={`Add one ${product.name}`} onClick={() => changeQuantity(product.id, 1)}><Plus size={15} /></button>
              </div>
            </div>)}</div>
            <div className="cart-total"><span>Total</span><strong>{money.format(total)}</strong></div>
            <Button className="full-button" onClick={() => { checkout(); setConfirmed(true); toast.success("Demo order placed"); }}>Place demo order</Button>
          </> : <div className="empty-state">Your bag is empty.</div>}
      </AppDrawer>
    </>
  );
}
