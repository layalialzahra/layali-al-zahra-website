import React from 'react';
export default function NotFoundPage({onNavigate}:{onNavigate:(page:string)=>void}) {
 return <div className="lz-not-found"><div><h1>404</h1><h2>That page has moved.</h2><p>Return to the lounge to discover services, packages and beauty articles.</p><a className="lz-primary-action" href="/">Return to the lounge</a></div></div>;
}
