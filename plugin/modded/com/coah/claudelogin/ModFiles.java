package com.coah.claudelogin;

import java.io.IOException;
import java.io.InputStream;

public interface ModFiles {
    String id();

    void visit(String folder, Visitor visitor) throws IOException;

    interface Visitor {
        void file(String path, Contents contents) throws IOException;
    }

    interface Contents {
        InputStream open() throws IOException;
    }
}
