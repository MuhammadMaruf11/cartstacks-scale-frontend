import React from "react";
import AboutComp from "./_components";

import { aboutMetadata } from "@/lib/contentSeo";

export const generateMetadata = aboutMetadata;

const page = () => {
  return <AboutComp />;
};

export default page;
