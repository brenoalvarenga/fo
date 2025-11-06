sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"fo/fo/test/integration/pages/HeaderDeepSetMain"
], function (JourneyRunner, HeaderDeepSetMain) {
    'use strict';

    var runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('fo/fo') + '/test/flpSandbox.html#fofo-tile',
        pages: {
			onTheHeaderDeepSetMain: HeaderDeepSetMain
        },
        async: true
    });

    return runner;
});

