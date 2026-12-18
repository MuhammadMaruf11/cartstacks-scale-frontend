import HeaderSetupComp from "./_components/HeaderSetupComp";

const HeaderSetupPage = () => {
  return (
    <div className="">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Header Setup</h1>
<p className="admin-page-desc">Top-bar and navigation content shown in the storefront header.</p>
</div>
      </div>
      <HeaderSetupComp />
    </div>
  );
};

export default HeaderSetupPage;
