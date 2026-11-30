/** Developer mode (`?debug=1`): typed input box and provider/key status. Hidden from users. */
export const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
