import { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router";
import { setActionNavigator } from "@/lib/action";
import { PageLoading } from "@/components/PageBoundary";
import SiteLayout from "@/pages/site/SiteLayout";
import Home from "@/pages/site/Home";
import Cars from "@/pages/site/Cars";
import Car from "@/pages/site/Car";
import About from "@/pages/site/About";
import Contact from "@/pages/site/Contact";
import SellYourCar from "@/pages/site/SellYourCar";
import Privacy from "@/pages/site/Privacy";
import Terms from "@/pages/site/Terms";
import NotFound from "@/pages/NotFound";

/* The admin is loaded only when someone opens /admin, so visitors download less. */
const AdminLayout = lazy(() => import("@/pages/admin/AdminLayout"));
const Login = lazy(() => import("@/pages/admin/Login"));
const Dashboard = lazy(() => import("@/pages/admin/Dashboard"));
const AdminCars = lazy(() => import("@/pages/admin/Cars"));
const NewCar = lazy(() => import("@/pages/admin/NewCar"));
const EditCar = lazy(() => import("@/pages/admin/EditCar"));
const Ads = lazy(() => import("@/pages/admin/Ads"));
const NewAd = lazy(() => import("@/pages/admin/NewAd"));
const EditAd = lazy(() => import("@/pages/admin/EditAd"));
const Placement = lazy(() => import("@/pages/admin/Placement"));
const Leads = lazy(() => import("@/pages/admin/Leads"));
const Requirements = lazy(() => import("@/pages/admin/Requirements"));
const FollowUps = lazy(() => import("@/pages/admin/FollowUps"));
const Settings = lazy(() => import("@/pages/admin/Settings"));
const Users = lazy(() => import("@/pages/admin/Users"));
const Activity = lazy(() => import("@/pages/admin/Activity"));
const Account = lazy(() => import("@/pages/admin/Account"));
const Approvals = lazy(() => import("@/pages/admin/Approvals"));

/** New page → top of the page (unless the link asked to keep the position, like Next.js scroll={false}). */
function ScrollManager() {
  const location = useLocation();
  const type = useNavigationType();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (type === "POP") return;
    if ((location.state as { keepScroll?: boolean } | null)?.keepScroll) return;
    window.scrollTo(0, 0);
  }, [location, type]);
  return null;
}

/** Lets actions that end in a redirect (login, logout) move to the next page. */
function ActionNavigator() {
  const navigate = useNavigate();
  useEffect(() => void setActionNavigator((to) => navigate(to)), [navigate]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <ActionNavigator />
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<Home />} />
            <Route path="cars" element={<Cars />} />
            <Route path="cars/:slug" element={<Car />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="sell-your-car" element={<SellYourCar />} />
            <Route path="privacy-policy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="admin/login" element={<Login />} />
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="cars" element={<AdminCars />} />
            <Route path="cars/new" element={<NewCar />} />
            <Route path="cars/:id" element={<EditCar />} />
            <Route path="ads" element={<Ads />} />
            <Route path="ads/new" element={<NewAd />} />
            <Route path="ads/:id" element={<EditAd />} />
            <Route path="placement" element={<Placement />} />
            <Route path="leads" element={<Leads />} />
            <Route path="requirements" element={<Requirements />} />
            <Route path="follow-ups" element={<FollowUps />} />
            <Route path="settings" element={<Settings />} />
            <Route path="users" element={<Users />} />
            <Route path="activity" element={<Activity />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
